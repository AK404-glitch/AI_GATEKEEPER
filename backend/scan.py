import os
import re
from collections import Counter


LANG_EXTENSIONS = {
    ".py": "Python",
    ".js": "JavaScript",
    ".jsx": "React",
    ".ts": "TypeScript",
    ".tsx": "React",
    ".java": "Java",
    ".go": "Go",
    ".rb": "Ruby",
    ".php": "PHP",
    ".sql": "SQL",
    ".yaml": "YAML",
    ".yml": "YAML",
    ".json": "JSON",
    ".env": "Environment",
    ".sh": "Shell",
    ".tf": "Terraform",
    ".md": "Markdown",
}

TEXT_EXTENSIONS = set(LANG_EXTENSIONS.keys()) | {
    ".toml",
    ".ini",
    ".cfg",
    ".conf",
    ".dockerfile",
    ".xml",
    ".txt",
    ".properties",
}

SEVERITY_ORDER = {
    "CRITICAL": 0,
    "HIGH": 1,
    "MEDIUM": 2,
    "LOW": 3,
    "INFO": 4,
}

DOMAIN_DEFAULTS = {
    "Security": 100,
    "Reliability": 100,
    "Architecture": 100,
    "Operations": 100,
}

RULES = [
    {
        "domain": "Security",
        "category": "Secrets",
        "severity": "CRITICAL",
        "title": "Hardcoded credential candidate",
        "pattern": re.compile(
            r"(password|secret|token|api[_-]?key|access[_-]?key)\s*[:=]\s*['\"]?[A-Za-z0-9_\-\/+=]{8,}['\"]?",
            re.I,
        ),
        "why": "Credentials committed into source are a direct deployment blocker.",
        "fix": "Move secrets to a secret manager or environment variables and rotate the exposed value.",
    },
    {
        "domain": "Security",
        "category": "Code execution",
        "severity": "HIGH",
        "title": "Dynamic code execution",
        "pattern": re.compile(r"\b(eval|exec)\s*\("),
        "why": "Dynamic execution paths make code review and runtime behavior harder to govern.",
        "fix": "Replace with structured parsing or an allow-listed command strategy.",
    },
    {
        "domain": "Security",
        "category": "Shelling out",
        "severity": "HIGH",
        "title": "Shell invocation detected",
        "pattern": re.compile(r"subprocess\.(run|Popen)\(.*shell\s*=\s*True", re.I),
        "why": "Shell execution with interpolation can create injection risk.",
        "fix": "Pass command arguments as an array and avoid `shell=True`.",
    },
    {
        "domain": "Reliability",
        "category": "Networking",
        "severity": "HIGH",
        "title": "HTTP request without timeout",
        "pattern": re.compile(r"requests\.(get|post|put|patch|delete)\("),
        "why": "Unbounded outbound calls can hang workers and degrade release reliability.",
        "fix": "Set explicit request timeouts and define retry behavior.",
    },
    {
        "domain": "Reliability",
        "category": "Error handling",
        "severity": "MEDIUM",
        "title": "Broad exception handler",
        "pattern": re.compile(r"except\s+Exception\s*:"),
        "why": "Generic exception handlers hide failure modes and make incident triage slower.",
        "fix": "Catch the narrow exception types you expect and log structured context.",
    },
    {
        "domain": "Reliability",
        "category": "Control flow",
        "severity": "MEDIUM",
        "title": "Infinite loop candidate",
        "pattern": re.compile(r"while\s+True\s*:"),
        "why": "Unbounded loops need explicit shutdown and backoff controls.",
        "fix": "Add termination conditions, backoff, and observability around the loop.",
    },
    {
        "domain": "Architecture",
        "category": "Maintainability",
        "severity": "MEDIUM",
        "title": "TODO/FIXME present in source",
        "pattern": re.compile(r"\b(TODO|FIXME|HACK)\b"),
        "why": "Outstanding implementation shortcuts are useful delivery signals for release review.",
        "fix": "Resolve or explicitly track the item before promoting the build.",
    },
    {
        "domain": "Operations",
        "category": "Observability",
        "severity": "LOW",
        "title": "Logging usage detected",
        "pattern": re.compile(r"\b(logging\.|logger\.|console\.log\()"),
        "why": "Logging signals are useful, but they should be structured and production-appropriate.",
        "fix": "Confirm logs are structured, scrubbed, and connected to monitoring.",
    },
]

IGNORED_DIRS = {
    ".git",
    "node_modules",
    "__pycache__",
    ".next",
    "dist",
    "build",
    ".venv",
    "venv",
    ".idea",
}


def is_text_file(filepath):
    ext = os.path.splitext(filepath)[1].lower()
    if ext in TEXT_EXTENSIONS:
        return True
    try:
        with open(filepath, "rb") as handle:
            sample = handle.read(512)
        return b"\0" not in sample
    except OSError:
        return False


def normalize_path(path, root):
    return os.path.relpath(path, root)


def detect_languages(root):
    lang_count = Counter()
    for dirpath, dirnames, files in os.walk(root):
        dirnames[:] = [name for name in dirnames if name not in IGNORED_DIRS]
        for filename in files:
            ext = os.path.splitext(filename)[1].lower()
            lang = LANG_EXTENSIONS.get(ext)
            if lang:
                lang_count[lang] += 1
    return dict(lang_count.most_common())


def build_finding(rule, filepath, root, line_number, line_text):
    return {
        "title": rule["title"],
        "domain": rule["domain"],
        "category": rule["category"],
        "severity": rule["severity"],
        "file": normalize_path(filepath, root),
        "line": line_number,
        "snippet": line_text.strip()[:180],
        "why": rule["why"],
        "fix": rule["fix"],
    }


def scan_file(filepath, root):
    if not is_text_file(filepath):
        return []

    findings = []
    try:
        with open(filepath, encoding="utf-8", errors="ignore") as handle:
            for line_number, line in enumerate(handle, start=1):
                for rule in RULES:
                    if rule["title"] == "HTTP request without timeout":
                        if rule["pattern"].search(line) and "timeout=" not in line:
                            findings.append(build_finding(rule, filepath, root, line_number, line))
                        continue
                    if rule["pattern"].search(line):
                        findings.append(build_finding(rule, filepath, root, line_number, line))
    except OSError:
        return []
    return findings


def scan_project(root):
    findings = []
    file_count = 0
    text_file_count = 0
    total_lines = 0
    large_files = []
    dependency_signals = []

    for dirpath, dirnames, files in os.walk(root):
        dirnames[:] = [name for name in dirnames if name not in IGNORED_DIRS]
        for filename in files:
            filepath = os.path.join(dirpath, filename)
            file_count += 1

            if os.path.getsize(filepath) > 500 * 1024:
                large_files.append(normalize_path(filepath, root))
                findings.append(
                    {
                        "title": "Oversized source artifact",
                        "domain": "Architecture",
                        "category": "Maintainability",
                        "severity": "HIGH",
                        "file": normalize_path(filepath, root),
                        "line": None,
                        "snippet": "",
                        "why": "Very large files often hide multiple responsibilities and slow review cycles.",
                        "fix": "Split the file into focused modules with clearer ownership boundaries.",
                    }
                )

            if filename in {"package-lock.json", "poetry.lock", "requirements.txt", "Pipfile.lock"}:
                dependency_signals.append(normalize_path(filepath, root))

            if not is_text_file(filepath):
                continue

            text_file_count += 1
            try:
                with open(filepath, encoding="utf-8", errors="ignore") as handle:
                    total_lines += sum(1 for _ in handle)
            except OSError:
                continue

            findings.extend(scan_file(filepath, root))

    if file_count > 150:
        findings.append(
            {
                "title": "Repository complexity threshold exceeded",
                "domain": "Architecture",
                "category": "Complexity",
                "severity": "MEDIUM",
                "file": "",
                "line": None,
                "snippet": "",
                "why": "Large repositories need stronger ownership, release process, and dependency governance.",
                "fix": "Add ownership boundaries, service maps, and release guardrails for critical paths.",
            }
        )

    return {
        "findings": findings,
        "stats": {
            "file_count": file_count,
            "text_file_count": text_file_count,
            "total_lines": total_lines,
            "large_file_count": len(large_files),
            "dependency_manifest_count": len(dependency_signals),
        },
    }


def score_findings(findings):
    domain_scores = dict(DOMAIN_DEFAULTS)
    penalties = {
        "CRITICAL": 35,
        "HIGH": 18,
        "MEDIUM": 10,
        "LOW": 4,
        "INFO": 0,
    }

    for finding in findings:
        domain = finding["domain"]
        domain_scores[domain] = max(0, domain_scores[domain] - penalties[finding["severity"]])

    scored_domains = {}
    for domain, score in domain_scores.items():
        if score >= 85:
            level = "Healthy"
        elif score >= 65:
            level = "Watch"
        else:
            level = "At Risk"
        scored_domains[domain] = {"score": score, "level": level}

    critical_count = sum(1 for finding in findings if finding["severity"] == "CRITICAL")
    high_count = sum(1 for finding in findings if finding["severity"] == "HIGH")

    overall = int(sum(item["score"] for item in scored_domains.values()) / len(scored_domains))

    if critical_count > 0 or overall < 50:
        decision = "BLOCK"
    elif high_count >= 3 or overall < 75:
        decision = "REVIEW"
    else:
        decision = "APPROVE"

    return scored_domains, overall, decision


def summarize_findings(findings):
    severity_counts = Counter(finding["severity"] for finding in findings)
    domain_counts = Counter(finding["domain"] for finding in findings)
    category_counts = Counter(finding["category"] for finding in findings)
    return {
        "by_severity": dict(severity_counts),
        "by_domain": dict(domain_counts),
        "top_categories": [
            {"category": category, "count": count}
            for category, count in category_counts.most_common(5)
        ],
    }


def release_recommendation(decision, findings):
    critical = sum(1 for finding in findings if finding["severity"] == "CRITICAL")
    high = sum(1 for finding in findings if finding["severity"] == "HIGH")

    if decision == "BLOCK":
        status = "Do not release"
        rationale = "Critical governance risks need remediation before this build should move forward."
        actions = [
            "Remove exposed secrets or credentials and rotate any value that may have leaked.",
            "Review the highest-severity findings with engineering and security owners.",
            "Re-run the gate after fixes to confirm the risk profile is reduced.",
        ]
    elif decision == "REVIEW":
        status = "Release with review"
        rationale = "The codebase is close, but notable reliability or maintainability issues still need owner sign-off."
        actions = [
            "Assign owners for each high-severity issue before deployment.",
            "Add targeted remediation tickets and confirm rollback readiness.",
            "Validate observability, timeout, and exception-handling coverage on risky paths.",
        ]
    else:
        status = "Ready for controlled release"
        rationale = "No blocking issues were detected, though normal engineering review still applies."
        actions = [
            "Proceed with standard peer review and deployment checks.",
            "Track lower-severity cleanup items in the next sprint.",
            "Keep the gate in CI so regressions are caught earlier.",
        ]

    return {
        "status": status,
        "rationale": rationale,
        "critical_findings": critical,
        "high_findings": high,
        "next_actions": actions,
    }


def build_report(scan_result, languages):
    findings = sorted(
        scan_result["findings"],
        key=lambda finding: (
            SEVERITY_ORDER.get(finding["severity"], 99),
            finding["domain"],
            finding["file"],
            finding["line"] or 0,
        ),
    )

    domain_scores, governance_score, decision = score_findings(findings)
    summary = summarize_findings(findings)
    recommendation = release_recommendation(decision, findings)
    stats = scan_result["stats"]

    if decision == "BLOCK":
        executive_summary = (
            "AI Gatekeeper found release-blocking issues. Resolve the critical findings before approving deployment."
        )
    elif decision == "REVIEW":
        executive_summary = (
            "AI Gatekeeper recommends a human review pass. The build is promising, but several risks still deserve owner sign-off."
        )
    else:
        executive_summary = (
            "AI Gatekeeper sees a healthy baseline. The project looks ready for a controlled release with normal engineering checks."
        )

    return {
        "governance_score": governance_score,
        "deployment_decision": decision,
        "executive_summary": executive_summary,
        "domain_scores": domain_scores,
        "summary": summary,
        "release_recommendation": recommendation,
        "findings": findings[:12],
        "languages": languages,
        "project_profile": {
            "file_count": stats["file_count"],
            "text_file_count": stats["text_file_count"],
            "total_lines": stats["total_lines"],
            "large_file_count": stats["large_file_count"],
            "dependency_manifest_count": stats["dependency_manifest_count"],
            "language_count": len(languages),
        },
    }
