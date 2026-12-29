import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const htmlFiles = readdirSync(root).filter((file) => file.endsWith('.html'));
const publicFiles = [...htmlFiles, 'script.js', 'motion.js', 'modern-2026.css', 'styles.css', 'briefing.js', 'briefing-schema.js', 'briefing.css', '_headers'].filter((file) => existsSync(join(root, file)));
const publicText = publicFiles.map((file) => readFileSync(join(root, file), 'utf8')).join('\n');
const headers = existsSync(join(root, '_headers')) ? readFileSync(join(root, '_headers'), 'utf8') : '';
const functionsExist = ['contact.mts', 'csp-report.mts', 'security-metrics.mts'].every((file) =>
  existsSync(join(root, 'netlify', 'functions', file))
);
const edgeShieldPath = join(root, 'netlify', 'edge-functions', 'request-shield.js');
const edgeShield = existsSync(edgeShieldPath) ? readFileSync(edgeShieldPath, 'utf8') : '';
const contactFunction = existsSync(join(root, 'netlify', 'functions', 'contact.mts')) ? readFileSync(join(root, 'netlify', 'functions', 'contact.mts'), 'utf8') : '';
const packageJson = existsSync(join(root, 'package.json')) ? readFileSync(join(root, 'package.json'), 'utf8') : '';

const headerNames = [
  'Content-Security-Policy',
  'X-Content-Type-Options',
  'X-Frame-Options',
  'Referrer-Policy',
  'Permissions-Policy',
  'Strict-Transport-Security',
  'Cross-Origin-Opener-Policy',
  'Cross-Origin-Resource-Policy',
  'Origin-Agent-Cluster',
  'X-Permitted-Cross-Domain-Policies',
  'Reporting-Endpoints'
];

const checks = [
  {
    id: 'external_form_endpoint_removed',
    pass: !/formspree\.io|<form[^>]+action=["']https?:\/\//i.test(publicText)
  },
  {
    id: 'contact_forms_use_api_proxy',
    pass: htmlFiles.every((file) => {
      const html = readFileSync(join(root, file), 'utf8');
      const forms = html.match(/<form\b[^>]*data-secure-contact[^>]*>/gi) || [];
      return forms.every((form) => /\saction=["']\/api\/contact["']/i.test(form));
    })
  },
  {
    id: 'no_browser_storage_for_leads',
    pass: !/localStorage|sessionStorage|indexedDB/i.test(publicText)
  },
  {
    id: 'dangerous_dom_sinks_removed',
    pass: !/innerHTML|insertAdjacentHTML|eval\s*\(|new Function\s*\(/i.test(publicText)
  },
  {
    id: 'inline_style_attributes_removed',
    pass: !/\sstyle=["']/i.test(publicText)
  },
  {
    id: 'script_csp_without_unsafe_inline',
    pass: /script-src 'self'/i.test(headers) && !/script-src[^\n;]*'unsafe-inline'/i.test(headers)
  },
  {
    id: 'connect_src_self_only',
    pass: /connect-src 'self'/i.test(headers) && !/connect-src[^\n]*formspree/i.test(headers)
  },
  {
    id: 'csp_reporting_enabled',
    pass: /report-uri \/api\/csp-report/i.test(headers) && /Reporting-Endpoints/i.test(headers)
  },
  {
    id: 'security_functions_present',
    pass: functionsExist
  },
  {
    id: 'strict_header_set',
    pass: headerNames.filter((name) => headers.includes(name)).length >= 10
  },
  {
    id: 'edge_request_shield_present',
    pass: /requestShield/.test(edgeShield) && /path: '\/\*'/.test(edgeShield)
  },
  {
    id: 'edge_ddos_rate_limit_present',
    pass: /rateLimit/.test(edgeShield) && /windowLimit:\s*240/.test(edgeShield) && /aggregateBy:\s*\['ip', 'domain'\]/.test(edgeShield)
  },
  {
    id: 'contact_api_rate_limit_present',
    pass: /rateLimit/.test(contactFunction) && /windowLimit:\s*10/.test(contactFunction)
  },
  {
    id: 'contact_durable_storage_present',
    pass: /getStore/.test(contactFunction) && /contact-submissions/.test(contactFunction) && /setJSON/.test(contactFunction) && /@netlify\/blobs/.test(packageJson)
  },
  {
    id: 'sql_injection_patterns_blocked',
    pass: /union/.test(contactFunction) && /information_schema/.test(contactFunction) && /xp_cmdshell/.test(contactFunction)
  },
  {
    id: 'probe_and_traversal_patterns_blocked',
    pass: /wp-login/.test(edgeShield) && /\.env/.test(edgeShield) && /%2e%2e/.test(edgeShield)
  }
];

const passed = checks.filter((check) => check.pass).length;
const score = Math.round((passed / checks.length) * 100);
const report = {
  generatedAt: new Date().toISOString(),
  score,
  passed,
  total: checks.length,
  checks: checks.map((check) => ({ id: check.id, status: check.pass ? 'pass' : 'fail' }))
};

if (process.argv.includes('--write')) {
  writeFileSync(join(root, '.well-known', 'security-metrics.json'), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));

if (process.argv.includes('--check') && passed !== checks.length) {
  process.exit(1);
}
