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
  /** Optional CloudFront WAFv2 WebACL ARN */
  webAclArn?: string;
  /** The S3 bucket name (must be globally unique) */
  bucketName: string;
  /** The domain names served by this distribution, e.g. ["georgiavotesvisual.com", "www.georgiavotesvisual.com"] */
  domainNames: string[];
  /** Name of the Origin Access Control resource */
  originAccessControlName: string;
  /** Origin ID on the CloudFront distribution */
  originId: string;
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
        compress: true,
      },
      domainNames: props.domainNames,
      certificate: props.certificate,
      webAclId: props.webAclArn,
      defaultRootObject: "index.html",
      // Serve index.html for any unknown path so TanStack Router can handle routing client-side
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
          ttl: cdk.Duration.seconds(10),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
          ttl: cdk.Duration.seconds(10),
        },
      ],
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
