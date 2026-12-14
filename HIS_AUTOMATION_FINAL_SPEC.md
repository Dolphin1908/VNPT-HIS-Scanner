# VNPT HIS Smart Scanner
## Internal Optimization Specification
Target version: v5.0.0

Purpose:
Refactor and optimize the project for **internal clinical workflow automation**.

Constraints:

- no server
- no external infrastructure
- no patient data persistence
- optimized for personal/internal usage
- comply with patient data protection regulations

This project is NOT intended for public distribution.

---

# 1. Core Design Principles

## Local First

All logic must run inside the browser extension.

No backend services.

No external API transmission except existing HIS requests.

---

## Minimal Data Retention

Patient data must never be stored persistently.

Allowed:

runtime memory during workflow execution.

Forbidden:

- localStorage patient data
- chrome.storage clinical data
- logs containing clinical text

---

## Workflow First

Focus on automating administrative HIS workflows:

- patient list scanning
- vitals display
- treatment timeline parsing
- form autofill
- structured summary generation

---

## Fail Safe Design

If any feature fails:

system must continue working.

Example:

AI summary fails → fallback to rule-based summary.

---

# 2. Target Project Structure

extension/

content.js  
injected.js  

workflows/  
scan-room.workflow.js  
vitals-fetch.workflow.js  
history-summary.workflow.js  
form-autofill.workflow.js  

templates/  
progress-note.txt  
discharge-summary.txt  

parsers/  
treatment-parser.js  

config/  
selectors.json  
settings.json  

storage/  
settings-store.js  

ui/  
dashboard.js  
quick-actions.js  

utils/  
logger.js  
validators.js  
retry.js  

---

# 3. Remove Unnecessary Complexity

The AI agent must remove:

- server logic
- API proxy code
- licensing systems
- telemetry systems
- centralized audit logs
- enterprise infrastructure components

Keep project lightweight.

---

# 4. Security and Data Protection

## Prohibited Storage

Do not store:

- patient name
- MRN
- diagnosis
- treatment notes
- phone numbers
- addresses

Forbidden locations:

localStorage  
chrome.storage  
logs  

---

## Allowed Storage

Only store:

- UI settings
- feature toggles

Example:

{
"darkMode": true,
"autoScan": true
}

---

## Logging Policy

Logs may contain:

timestamp  
workflow name  
error code  
module  

Logs must NOT contain clinical text.

---

# 5. Workflow System

Each workflow must follow this structure:

start workflow  
fetch HIS data  
process data  
generate output  
update UI  

Required workflows:

Scan Room  
Fetch Vitals  
History Summary  
Form Autofill  

---

# 6. Treatment Timeline Parser

Create:

parsers/treatment-parser.js

Purpose:

convert raw treatment logs into structured clinical timeline.

Example input:

20/02: sốt 38.5  
21/02: ceftriaxone  
22/02: giảm sốt  

Output:

Ngày 20/02: bệnh nhân sốt 38.5°C  
Ngày 21/02: bắt đầu ceftriaxone  
Ngày 22/02: lâm sàng cải thiện  

Implementation must be rule-based.

Do not depend on AI.

---

# 7. Template Engine

Templates located in:

templates/

Example template:

Bệnh nhân {AGE} tuổi.

Vào viện vì: {REASON}

Quá trình điều trị:

{TIMELINE}

Hiện tại:

{CURRENT_STATUS}

Placeholders must be replaced using workflow data.

---

# 8. Centralized Selectors

All selectors stored in:

config/selectors.json

Example:

{
"patientGrid": "#grdBenhNhan",
"patientRows": "#grdBenhNhan tbody tr",
"weightField": "#textfield_1535",
"heightField": "#textfield_1536"
}

Selectors must not be hardcoded in scripts.

---

# 9. Configuration

Store global configuration in:

config/settings.json

Example:

{
"scanTimeout": 5000,
"apiTimeout": 8000
}

Replace all hardcoded timeouts.

---

# 10. DOM Observation Optimization

MutationObserver must observe only required nodes.

Bad:

observe(document.body)

Correct:

observe(patientGridContainer)

---

# 11. Injected Script Modularization

Split injected.js logic into:

injected/

ajax-interceptor.js  
grid-hook.js  
token-capture.js  

Responsibilities:

ajax-interceptor → intercept HIS API calls  
grid-hook → detect patient row selection  
token-capture → extract auth tokens  

---

# 12. Quick Action UI

Add floating quick actions:

📋 Autofill Form  
📊 Show Vitals  
📑 Generate Summary  

Buttons must appear only when relevant.

---

# 13. Settings Panel

Settings must include:

toggle auto scan  
toggle vitals display  
toggle history summary  
toggle template autofill  

Stored in settings-store.

---

# 14. Error Handling

Silent errors are forbidden.

Bad:

catch(e){}

Correct:

catch(e){
logger.error("workflow_error", e)
}

---

# 15. Retry Mechanism

Create:

utils/retry.js

Policy:

maxAttempts = 3  
exponential backoff  

Use for HIS API calls.

---

# 16. Performance Optimization

Optimize:

DOM scanning  
MutationObserver scope  
API request batching  

Use IntersectionObserver when possible.

---

# 17. Testing

Add Jest tests.

Test modules:

treatment parser  
template engine  
workflow execution  
selectors  

Target coverage:

80%

---

# 18. Project Cleanup

Remove:

old zip files  
unused modules  
coverage artifacts  

Ensure repository is clean.

---

# 19. Version Update

Update project version to:

5.0.0

Update files:

manifest.json  
package.json  
README.md  

---

# 20. Final Validation Checklist

✓ no hardcoded selectors  
✓ no persistent clinical data  
✓ parser implemented  
✓ template engine implemented  
✓ workflows working  
✓ injected logic modularized  
✓ safe logging  
✓ extension loads without errors  

---

END OF SPEC