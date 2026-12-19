#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { DnsStack } from "../lib/dns-stack.ts";
import { CertificateStack } from "../lib/certificate-stack.ts";
import { WafStack } from "../lib/waf-stack.ts";
import { HostingStack } from "../lib/hosting-stack.ts";
import { GithubActionsStack } from "../lib/github-actions-stack.ts";

const app = new cdk.App();

// All stacks deploy to us-east-1 — required for CloudFront + ACM + CloudFront WAFv2.
const env: cdk.Environment = {
  account: "123871754011",
  region: "us-east-1",
};

// 1. Route53 hosted zone for georgiavotesvisual.com
const dns = new DnsStack(app, "GaVotesDns", { env });

// 2. Wildcard ACM certificate (covers *.georgiavotesvisual.com + apex)
//    DNS validation records are written automatically to the hosted zone.
const cert = new CertificateStack(app, "GaVotesCertificate", {
  env,
  hostedZone: dns.hostedZone,
});
cert.addStackDependency(dns);

// 3. CloudFront WAFv2 WebACLs (bundled with each distribution's CloudFront Free plan)
const waf = new WafStack(app, "GaVotesWaf", { env });

// 4. Production: georgiavotesvisual.com + www.georgiavotesvisual.com
const prod = new HostingStack(app, "GaVotesProd", {
  env,
  hostedZone: dns.hostedZone,
  certificate: cert.certificate,
  webAclArn: waf.prodWebAclArn,
  bucketName: "georgiavotesvisual",
  domainNames: ["georgiavotesvisual.com", "www.georgiavotesvisual.com"],
  originAccessControlName: "georgiavotesvisual.s3.us-east-1.amazonaws.com",
  originId: "S3-georgiavotesvisual",
});
prod.addStackDependency(cert);
prod.addStackDependency(waf);

// 5. Staging / latest: latest.georgiavotesvisual.com
const latest = new HostingStack(app, "GaVotesLatest", {
  env,
  hostedZone: dns.hostedZone,
  certificate: cert.certificate,
  webAclArn: waf.latestWebAclArn,
  bucketName: "georgiavotesvisual-latest",
  domainNames: ["latest.georgiavotesvisual.com"],
  originAccessControlName: "georgiavotesvisual-latest.s3.us-east-1.amazonaws.com",
  originId: "georgiavotesvisual-latest.s3-website-us-east-1.amazonaws.com",
  noIndex: true,
});
latest.addStackDependency(cert);
latest.addStackDependency(waf);

// 6. IAM OIDC role used by GitHub Actions to deploy
new GithubActionsStack(app, "GaVotesGithubActions", {
  env,
  buckets: [prod.bucket, latest.bucket],
  distributions: [prod.distribution, latest.distribution],
  githubOrg: "asdfjkalsdfla",
  githubRepo: "gavotesfrontend",
});
