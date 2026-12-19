import * as cdk from "aws-cdk-lib";
import * as wafv2 from "aws-cdk-lib/aws-wafv2";
import { Construct } from "constructs";

function createManagedWebAcl(scope: Construct, id: string, name: string): wafv2.CfnWebACL {
  const webAcl = new wafv2.CfnWebACL(scope, id, {
    name,
    scope: "CLOUDFRONT",
    defaultAction: { allow: {} },
    visibilityConfig: {
      sampledRequestsEnabled: true,
      cloudWatchMetricsEnabled: true,
      metricName: name,
    },
    rules: [
      {
        name: "RateLimitPerIp",
        priority: 0,
        statement: {
          rateBasedStatement: {
            limit: 1500,
            aggregateKeyType: "IP",
          },
        },
        action: { block: {} },
        visibilityConfig: {
          sampledRequestsEnabled: true,
          cloudWatchMetricsEnabled: true,
          metricName: "RateLimitPerIp",
        },
      },
      {
        name: "AWS-AWSManagedRulesAmazonIpReputationList",
        priority: 1,
        statement: {
          managedRuleGroupStatement: {
            vendorName: "AWS",
            name: "AWSManagedRulesAmazonIpReputationList",
          },
        },
        overrideAction: { none: {} },
        visibilityConfig: {
          sampledRequestsEnabled: true,
          cloudWatchMetricsEnabled: true,
          metricName: "AWS-AWSManagedRulesAmazonIpReputationList",
        },
      },
      {
        name: "AWS-AWSManagedRulesKnownBadInputsRuleSet",
        priority: 2,
        statement: {
          managedRuleGroupStatement: {
            vendorName: "AWS",
            name: "AWSManagedRulesKnownBadInputsRuleSet",
          },
        },
        overrideAction: { none: {} },
        visibilityConfig: {
          sampledRequestsEnabled: true,
          cloudWatchMetricsEnabled: true,
          metricName: "AWS-AWSManagedRulesKnownBadInputsRuleSet",
        },
      },
      {
        name: "AWS-AWSManagedRulesCommonRuleSet",
        priority: 3,
        statement: {
          managedRuleGroupStatement: {
            vendorName: "AWS",
            name: "AWSManagedRulesCommonRuleSet",
          },
        },
        overrideAction: { none: {} },
        visibilityConfig: {
          sampledRequestsEnabled: true,
          cloudWatchMetricsEnabled: true,
          metricName: "AWS-AWSManagedRulesCommonRuleSet",
        },
      },
    ],
  });
  webAcl.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);
  return webAcl;
}

export class WafStack extends cdk.Stack {
  public readonly latestWebAcl: wafv2.CfnWebACL;
  public readonly latestWebAclArn: string;
  public readonly prodWebAcl: wafv2.CfnWebACL;
  public readonly prodWebAclArn: string;

  constructor(scope: Construct, id: string, props: cdk.StackProps) {
    super(scope, id, props);

    // CloudFront WAFv2 WebACLs (must be in us-east-1 with scope CLOUDFRONT).
    // Each CloudFront flat-rate pricing plan bundles its own dedicated WebACL.
    this.latestWebAcl = createManagedWebAcl(this, "CloudFrontWebAcl", "CreatedByCloudFront-e47363b5");
    this.latestWebAclArn = this.latestWebAcl.attrArn;

    this.prodWebAcl = createManagedWebAcl(this, "ProdCloudFrontWebAcl", "CreatedByCloudFront-231cd78b");
    this.prodWebAclArn = this.prodWebAcl.attrArn;

    new cdk.CfnOutput(this, "WebAclArn", {
      value: this.latestWebAclArn,
    });

    new cdk.CfnOutput(this, "ProdWebAclArn", {
      value: this.prodWebAclArn,
    });
  }
}
