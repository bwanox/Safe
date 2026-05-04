# Emergency Resources Verification

Verified on: May 1, 2026

## Sources reviewed
- Morocco Ministry of Health emergency page:
  https://www.sante.gov.ma/urgences/Pages/default.aspx
- Morocco Ministry of Health urgent-care communication referencing `141`:
  https://www.sante.gov.ma/Pages/actualites.aspx?idactu=97
- Morocco Ministry of Health COP22 health guidance PDF:
  https://www.sante.gov.ma/Documents/2016/11/D%C3%A9pliant%20Sanitaire%20COP22_fr%202V.pdf

## Current conclusion for SAFE beta
- `141`
  - Supported by the Ministry of Health as the national urgent medical call number / SAMU access.
  - Keep in product as the primary medical-emergency number.
- `190`
  - Present in the Ministry COP22 health guidance as police in urban areas.
  - SAFE currently uses `190` for police emergency.
- `150`
  - Present in the Ministry COP22 health guidance as firefighters.
- `177`
  - Present in the Ministry COP22 health guidance as Royal Gendarmerie.

## Important inconsistency
The Ministry health emergency page still shows older formatting for some numbers, including `19` for police and `15` for SAMU/fire services, while other Ministry documents and communications show `190`, `150`, and `141`.

## SAFE release rule
Before each public release:
1. Re-check the live Ministry of Health emergency page.
2. Re-check a current official Moroccan public-safety source for police/fire numbers.
3. Confirm that every in-app emergency label matches the exact official wording and number format used at that time.

## Product decision used in this codebase
For this beta hardening pass, SAFE uses:
- `141` for medical emergency / SAMU
- `190` for police emergency
- `150` for firefighters where shown

This should be revalidated before wider public rollout.
