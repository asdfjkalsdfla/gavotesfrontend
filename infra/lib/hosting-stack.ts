import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as route53targets from "aws-cdk-lib/aws-route53-targets";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import { Construct } from "constructs";

interface HostingStackProps extends cdk.StackProps {
  hostedZone: route53.IHostedZone;
  certificate: acm.ICertificate;
  /** CloudFront WAFv2 WebACL ARN */
  webAclArn: string;
  /** The S3 bucket name (must be globally unique) */
  bucketName: string;
  /**
   * The domain names served by this distribution.
   * The first entry is the canonical domain; any additional domains 301-redirect to it.
   * e.g. ["georgiavotesvisual.com", "www.georgiavotesvisual.com"]
   */
  domainNames: string[];
  /** Name of the Origin Access Control resource */
  originAccessControlName: string;
  /** Origin ID on the CloudFront distribution */
  originId: string;
  /** When true, attach an X-Robots-Tag: noindex, nofollow header on all responses (e.g. staging/latest) */
  noIndex?: boolean;
}

function buildViewerRequestCode(canonicalDomain: string, redirectHosts: string[]): string {
  const redirectBlock =
    redirectHosts.length > 0
      ? `
  const redirectHosts = ${JSON.stringify(redirectHosts.map((h) => h.toLowerCase()))};
  const host = request.headers.host && request.headers.host.value ? request.headers.host.value.toLowerCase() : "";
  if (redirectHosts.includes(host)) {
    const parts = [];
    for (const key in request.querystring) {
      const entry = request.querystring[key];
      if (entry.multiValue) {
        for (let i = 0; i < entry.multiValue.length; i++) {
          const val = entry.multiValue[i].value;
          parts.push(val === "" ? key : \`\${key}=\${val}\`);
        }
      } else {
        parts.push(entry.value === "" ? key : \`\${key}=\${entry.value}\`);
      }
    }
    const qs = parts.length > 0 ? \`?\${parts.join("&")}\` : "";
    return {
      statusCode: 301,
      statusDescription: "Moved Permanently",
      headers: {
        location: { value: \`https://${canonicalDomain}\${request.uri}\${qs}\` },
      },
    };
  }
`
      : "";

  return `function handler(event) {
  const request = event.request;${redirectBlock}
  const uri = request.uri;
  if (uri.startsWith("/assets/") || uri.startsWith("/static/") || /\\.[^/]+$/.test(uri)) {
    return request;
  }
  const normalized = uri.length > 1 && uri.endsWith("/") ? uri.slice(0, -1) : uri;
  if (
    normalized === "/" ||
    normalized === "/maps" ||
    normalized === "/table" ||
    normalized === "/scatter" ||
    normalized === "/counties" ||
    normalized === "/precincts/match" ||
    /^\\/counties\\/[^/]+\\/(maps|table|scatter)$/.test(normalized)
  ) {
    request.uri = normalized === "/" ? "/index.html" : normalized + "/index.html";
  } else {
    request.uri = "/_shell.html";
  }
  return request;
}
`;
}

export class HostingStack extends cdk.Stack {
  public readonly bucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: HostingStackProps) {
    super(scope, id, props);

    // Private bucket — CloudFront accesses it via Origin Access Control
    this.bucket = new s3.Bucket(this, "Bucket", {
      bucketName: props.bucketName,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // RETAIN protects your static data files when tearing down the CDK stack
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const originAccessControl = new cloudfront.S3OriginAccessControl(this, "OriginAccessControl", {
      originAccessControlName: props.originAccessControlName,
      signing: cloudfront.Signing.SIGV4_ALWAYS,
    });
    originAccessControl.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

    const [canonicalDomain, ...redirectHosts] = props.domainNames;
    const viewerRequestFunction = new cloudfront.Function(this, "ViewerRequestFunction", {
      comment: `Prerendered route + SPA fallback routing${redirectHosts.length > 0 ? ` and canonical redirect to ${canonicalDomain}` : ""}`,
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromInline(buildViewerRequestCode(canonicalDomain, redirectHosts)),
    });

    const functionAssociations: cloudfront.FunctionAssociation[] = [
      {
        function: viewerRequestFunction,
        eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
      },
    ];

    if (props.noIndex) {
      const noIndexFunction = new cloudfront.Function(this, "NoIndexResponseFunction", {
        comment: "Adds X-Robots-Tag: noindex, nofollow to prevent search engines from indexing staging",
        runtime: cloudfront.FunctionRuntime.JS_2_0,
        code: cloudfront.FunctionCode.fromInline(`function handler(event) {
  const response = event.response;
  response.headers["x-robots-tag"] = { value: "noindex, nofollow" };
  return response;
}
`),
      });

      functionAssociations.push({
        function: noIndexFunction,
        eventType: cloudfront.FunctionEventType.VIEWER_RESPONSE,
      });
    }

    this.distribution = new cloudfront.Distribution(this, "Distribution", {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(this.bucket, {
          originAccessControl,
          originId: props.originId,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        // Built-in cache policy: long TTL for hashed assets, respects Cache-Control headers
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
        functionAssociations,
        compress: true,
      },
      domainNames: props.domainNames,
      certificate: props.certificate,
      webAclId: props.webAclArn,
      defaultRootObject: "index.html",
      priceClass: cloudfront.PriceClass.PRICE_CLASS_ALL,
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_3_2025,
      sslSupportMethod: cloudfront.SSLMethod.SNI,
      enableIpv6: true,
    });
    this.distribution.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

    // Ensure the bucket policy is retained on stack teardown / import
    this.bucket.policy?.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

    const cfTarget = new route53targets.CloudFrontTarget(this.distribution);

    for (const [index, domainName] of props.domainNames.entries()) {
      const suffix = index === 0 ? "" : `${index + 1}`;
      // IPv4 alias record
      new route53.ARecord(this, `AliasRecord${suffix}`, {
        zone: props.hostedZone,
        recordName: domainName,
        target: route53.RecordTarget.fromAlias(cfTarget),
      });

      // IPv6 alias record
      new route53.AaaaRecord(this, `AliasRecordIpv6${suffix}`, {
        zone: props.hostedZone,
        recordName: domainName,
        target: route53.RecordTarget.fromAlias(cfTarget),
      });
    }

    new cdk.CfnOutput(this, "BucketName", { value: this.bucket.bucketName });
    new cdk.CfnOutput(this, "DistributionId", {
      value: this.distribution.distributionId,
    });
    new cdk.CfnOutput(this, "DistributionDomain", {
      value: this.distribution.distributionDomainName,
    });
  }
}
