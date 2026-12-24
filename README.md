147 nömrəli Texniki-Humanitar Fənlər Liseyinin vahid məktəb idarəetmə sistemi və elektron tədris portalı (LMS).

## İlkin test hesabları (mühit dəyişənləri təyin olunmadıqda)

Aşağıdakı `SEED_*_PASSWORD` dəyişənləri təyin olunmayıbsa, baza ilkin yaradıldıqda bu standart şifrələr istifadə olunur. Canlı istifadədən əvvəl bütün şifrələri mühit dəyişənləri ilə dəyişin.

| Rol | E-poçt | İlkin şifrə | Mühit dəyişəni |
| --- | --- | --- | --- |
| Direktor | `direktor@147thfl.edu.az` | `director147thfl!` | `SEED_ADMIN_PASSWORD` |
| Müəllim | `teacher@147thfl.edu.az` | `Teacher123!` | `SEED_TEACHER_PASSWORD` |
| Şagird | `student@147thfl.edu.az` | `Student123!` | `SEED_STUDENT_PASSWORD` |
| Valideyn | `parent@147thfl.edu.az` | `Parent123!` | `SEED_PARENT_PASSWORD` |

## PocketBase və Backblaze B2 mühit dəyişənləri

- `PORT` — server portu (standart: `7860`).
- `POCKETBASE_URL` — daxili PocketBase ünvanı (standart: `http://127.0.0.1:8090`).
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — PocketBase idarəetmə paneli (`/_/`) superuser hesabı.
- `B2_BUCKET_NAME`, `B2_ENDPOINT`, `B2_REGION`, `B2_KEY_ID`, `B2_APPLICATION_KEY` — Backblaze B2 (S3 API) və Litestream real-vaxt baza yedəkləməsi üçün dəyişənlər. (`B2_REGION` təyin olunmasa, `start.sh` onu `B2_ENDPOINT`-dən avtomatik çıxarır.)
