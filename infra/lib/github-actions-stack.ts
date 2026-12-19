import * as cdk from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import { Construct } from "constructs";

interface GithubActionsStackProps extends cdk.StackProps {
  buckets: s3.IBucket[];
  distributions: cloudfront.IDistribution[];
  /** GitHub org or username, e.g. "asdfjkalsdfla" */
  githubOrg: string;
  /** GitHub repository name, e.g. "gavotesfrontend" */
  githubRepo: string;
}

export class GithubActionsStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: GithubActionsStackProps) {
    super(scope, id, props);

    // Reference the existing account-wide GitHub OIDC provider (only one per AWS account is allowed).
    const provider = iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      this,
      "GithubOidcProvider",
      `arn:aws:iam::${this.account}:oidc-provider/token.actions.githubusercontent.com`,
    );

    const role = new iam.Role(this, "DeployRole", {
      roleName: "github-build-gavotesfrontend",
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          // Allow only pushes/workflows on `main` (and the `Beta` environment used by deploy.yml).
          "token.actions.githubusercontent.com:sub": [
            `repo:${props.githubOrg}/${props.githubRepo}:ref:refs/heads/main`,
            `repo:${props.githubOrg}/${props.githubRepo}:environment:Beta`,
          ],
        },
      }),
      description: "Assumed by GitHub Actions to deploy the GA Votes frontend and CDK stacks",
    });
    role.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

    // S3: allow syncing build output to both buckets
    for (const bucket of props.buckets) {
      bucket.grantReadWrite(role);
      bucket.grantDelete(role);
    }

    // CloudFront: allow creating cache invalidations on both distributions
    role.addToPolicy(
      new iam.PolicyStatement({
        sid: "CloudFrontInvalidate",
        actions: ["cloudfront:CreateInvalidation"],
        resources: props.distributions.map((d) => `arn:aws:cloudfront::${this.account}:distribution/${d.distributionId}`),
      }),
    );

    // CloudFormation: allow reading stack outputs (bucket names, distribution IDs) during deployment
    role.addToPolicy(
      new iam.PolicyStatement({
        sid: "ReadCdkStackOutputs",
        actions: ["cloudformation:DescribeStacks"],
        resources: [`arn:aws:cloudformation:${this.region}:${this.account}:stack/GaVotes*/*`],
      }),
    );

    // CDK: allow assuming CDK bootstrap roles to run `cdk diff` and `cdk deploy` from GitHub Actions
    role.addToPolicy(
      new iam.PolicyStatement({
        sid: "AssumeCdkBootstrapRoles",
        actions: ["sts:AssumeRole"],
        resources: [`arn:aws:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-${this.region}`],
      }),
    );

    new cdk.CfnOutput(this, "RoleArn", {
      description: "Use this ARN in the GitHub Actions role-to-assume field",
      value: role.roleArn,
    });
  }
}
