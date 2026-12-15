# Pharma CV Hiring & Candidate Screening Portal (Cloudflare Workers + D1)

A pharmaceutical-tailored CV screening portal built for **Cloudflare Workers & Pages** with shared **Cloudflare D1** database persistence (`hr-db`).

## What's Included
- **Saved Criteria Shortcuts (1-Click Apply & Permanent Storage):**
  - Pre-loaded with 6 ready-to-use Pharma presets: **QA Officer / Executive**, **QC Chemist (HPLC / Lab)**, **Production / Mfg Officer**, **Regulatory Affairs (RA)**, **F&D / R&D Scientist**, and **Pharma Sales / MR**.
  - Click any shortcut pill on the main banner to switch criteria and re-rank all stored CVs in one click.
  - Use **Save Current as Shortcut** on the dashboard or **Save as Shortcut** inside the criteria builder to save custom roles permanently into Cloudflare D1 so you never have to retype them.
- **Pharma Quick-Pick Skill & Qualification Chips:**
  - Clickable chip builder categorized into *Pharma Degrees & Qualifications* (`B.Pharm`, `M.Pharm`, `D.Pharm`, `Pharm.D`, `M.Sc`, `B.Sc`), *QA & Regulatory Compliance* (`cGMP`, `CAPA`, `SOP`, `Deviation Management`, `Process Validation`, `BMR`, `USFDA`, `WHO-GMP`), *QC & Analytical Lab* (`HPLC`, `UPLC`, `GC`, `Dissolution`, `Karl Fischer`, `Stability Studies`, `GLP`), *Production & F&D*, and *Regulatory, PV, Sales & ERP*.
- **Multi-Format CV Parsing + Returning Candidate Detection + Shortlisted Filter:**
  - Parses `.pdf`, `.docx`, `.txt`, and `.rtf` CVs, flags returning applicants by email/phone/name, supports `Shortlisted` status and filter tab, and provides a live post-interview `Selected` checkbox.
- **Sample Pharma CVs (`sample_cvs/`):** 4 realistic pharma resumes (QA, QC, Production, Regulatory Affairs) ready to test.

## Deploy Update to Your Cloudflare `hr` Worker
1. Unzip `cv-hiring-portal-cloudflare-pharma.zip` and open Terminal inside `cv-hiring-portal-cloudflare`.
2. Push to your GitHub `HR` repository:
   ```bash
   git init
   git add .
   git commit -m "Add Pharma criteria shortcuts, skill chip picker, and pharma taxonomy"
   git branch -M main
   git remote add origin https://github.com/dhairya9105ai/HR.git
   git push -f -u origin main
   ```
3. Cloudflare automatically builds and deploys `hr.synokemvendors.workers.dev` with your `hr-db` D1 database binding preserved in `wrangler.jsonc`.
