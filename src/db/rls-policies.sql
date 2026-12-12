-- ============================================================================
-- 147 THFL Portal — PostgreSQL Row Level Security (RLS) Policies
-- ============================================================================
-- Apply once to your Cloud SQL / PostgreSQL database:
--   psql "$DATABASE_URL" -f src/db/rls-policies.sql
--
-- Application integration:
--   Wrap queries inside `withUserDbContext(user.id, user.role, async (tx) => ...)`
--   defined in `src/db/index.ts`, which sets transaction-local session variables:
--     app.current_user_id
--     app.current_user_role
--
-- IMPORTANT NOTE FOR CLOUD SQL:
--   PostgreSQL table owners bypass RLS unless `FORCE ROW LEVEL SECURITY` is set
--   AND the application connects using a non-superuser/non-bypassrls role
--   (e.g. `CREATE ROLE thfl_app_user NOINHERIT LOGIN PASSWORD '...';`).
-- ============================================================================

BEGIN;

-- Safe non-recursive helper functions (SECURITY DEFINER prevents RLS recursion)
CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '');
$$;

CREATE OR REPLACE FUNCTION app_current_user_role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_user_role', true), '');
$$;

CREATE OR REPLACE FUNCTION app_is_admin() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT app_current_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION app_is_teacher_or_admin() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT app_current_user_role() IN ('admin', 'teacher');
$$;

CREATE OR REPLACE FUNCTION app_current_user_class_id() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT class_id FROM school_users WHERE id = app_current_user_id() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_is_parent_of(target_student_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM school_users u
    WHERE u.id = app_current_user_id()
      AND u.role = 'parent'
      AND u.child_ids IS NOT NULL
      AND u.child_ids ? target_student_id
  );
$$;

CREATE OR REPLACE FUNCTION app_teacher_teaches_class(target_class_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM school_users u
    WHERE u.id = app_current_user_id()
      AND u.role = 'teacher'
      AND (
        u.homeroom_class_id = target_class_id
        OR (u.teaching_class_ids IS NOT NULL AND u.teaching_class_ids ? target_class_id)
        OR (
          u.homeroom_class_id IS NULL
          AND (u.teaching_class_ids IS NULL OR jsonb_array_length(u.teaching_class_ids) = 0)
        )
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 1. User Identity & Account Tables (Strict PII Isolation)
-- ----------------------------------------------------------------------------
ALTER TABLE auth_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS auth_users_select_policy ON auth_users;
CREATE POLICY auth_users_select_policy ON auth_users
  FOR SELECT USING (
    app_is_admin() OR school_user_id = app_current_user_id()
  );
DROP POLICY IF EXISTS auth_users_write_policy ON auth_users;
CREATE POLICY auth_users_write_policy ON auth_users
  FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());

ALTER TABLE school_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS school_users_select_policy ON school_users;
CREATE POLICY school_users_select_policy ON school_users
  FOR SELECT USING (
    app_is_admin()
    OR id = app_current_user_id()
    OR (app_current_user_role() = 'teacher' AND archived = false)
    OR (app_current_user_role() IN ('student', 'parent') AND role IN ('teacher', 'admin') AND archived = false)
    OR (app_current_user_role() = 'parent' AND app_is_parent_of(id))
  );
DROP POLICY IF EXISTS school_users_write_policy ON school_users;
CREATE POLICY school_users_write_policy ON school_users
  FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());

-- ----------------------------------------------------------------------------
-- 2. Academic Records (Grades, Attendance, Homework, Exams, Discipline)
-- ----------------------------------------------------------------------------
ALTER TABLE grade_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_records FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_records_select_policy ON grade_records;
CREATE POLICY grade_records_select_policy ON grade_records
  FOR SELECT USING (
    app_is_admin()
    OR student_id = app_current_user_id()
    OR app_is_parent_of(student_id)
    OR app_teacher_teaches_class(class_id)
  );
DROP POLICY IF EXISTS grade_records_write_policy ON grade_records;
CREATE POLICY grade_records_write_policy ON grade_records
  FOR ALL
  USING (app_is_admin() OR app_teacher_teaches_class(class_id))
  WITH CHECK (app_is_admin() OR app_teacher_teaches_class(class_id));

ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS attendance_records_select_policy ON attendance_records;
CREATE POLICY attendance_records_select_policy ON attendance_records
  FOR SELECT USING (
    app_is_admin()
    OR student_id = app_current_user_id()
    OR app_is_parent_of(student_id)
    OR app_teacher_teaches_class(class_id)
  );
DROP POLICY IF EXISTS attendance_records_write_policy ON attendance_records;
CREATE POLICY attendance_records_write_policy ON attendance_records
  FOR ALL
  USING (app_is_admin() OR app_teacher_teaches_class(class_id))
  WITH CHECK (app_is_admin() OR app_teacher_teaches_class(class_id));

ALTER TABLE homework_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework_items FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS homework_items_select_policy ON homework_items;
CREATE POLICY homework_items_select_policy ON homework_items
  FOR SELECT USING (
    app_is_admin()
    OR app_teacher_teaches_class(class_id)
    OR (app_current_user_role() = 'student' AND class_id = app_current_user_class_id())
    OR (
      app_current_user_role() = 'parent'
      AND EXISTS (
        SELECT 1 FROM school_users s
        WHERE s.class_id = homework_items.class_id AND app_is_parent_of(s.id)
      )
    )
  );
DROP POLICY IF EXISTS homework_items_write_policy ON homework_items;
CREATE POLICY homework_items_write_policy ON homework_items
  FOR ALL
  USING (app_is_admin() OR app_teacher_teaches_class(class_id))
  WITH CHECK (app_is_admin() OR app_teacher_teaches_class(class_id));

ALTER TABLE exam_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_items FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS exam_items_select_policy ON exam_items;
CREATE POLICY exam_items_select_policy ON exam_items
  FOR SELECT USING (
    app_is_admin()
    OR app_teacher_teaches_class(class_id)
    OR (app_current_user_role() = 'student' AND class_id = app_current_user_class_id())
    OR (
      app_current_user_role() = 'parent'
      AND EXISTS (
        SELECT 1 FROM school_users s
        WHERE s.class_id = exam_items.class_id AND app_is_parent_of(s.id)
      )
    )
  );
DROP POLICY IF EXISTS exam_items_write_policy ON exam_items;
CREATE POLICY exam_items_write_policy ON exam_items
  FOR ALL
  USING (app_is_admin() OR app_teacher_teaches_class(class_id))
  WITH CHECK (app_is_admin() OR app_teacher_teaches_class(class_id));

ALTER TABLE discipline_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE discipline_records FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS discipline_records_select_policy ON discipline_records;
CREATE POLICY discipline_records_select_policy ON discipline_records
  FOR SELECT USING (
    app_is_admin()
    OR student_id = app_current_user_id()
    OR app_is_parent_of(student_id)
    OR app_teacher_teaches_class(class_id)
  );
DROP POLICY IF EXISTS discipline_records_write_policy ON discipline_records;
CREATE POLICY discipline_records_write_policy ON discipline_records
  FOR ALL
  USING (app_is_admin() OR app_teacher_teaches_class(class_id))
  WITH CHECK (app_is_admin() OR app_teacher_teaches_class(class_id));

-- ----------------------------------------------------------------------------
-- 3. Quizzes & Quiz Attempts (Prevent Answer Key / PIN / Cross-Student Leaks)
-- ----------------------------------------------------------------------------
ALTER TABLE online_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE online_quizzes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS online_quizzes_select_policy ON online_quizzes;
CREATE POLICY online_quizzes_select_policy ON online_quizzes
  FOR SELECT USING (
    app_is_admin()
    OR created_by_teacher_id = app_current_user_id()
    OR app_teacher_teaches_class(class_id)
    OR (app_current_user_role() = 'student' AND class_id = app_current_user_class_id())
  );
DROP POLICY IF EXISTS online_quizzes_write_policy ON online_quizzes;
CREATE POLICY online_quizzes_write_policy ON online_quizzes
  FOR ALL
  USING (app_is_admin() OR created_by_teacher_id = app_current_user_id())
  WITH CHECK (app_is_admin() OR app_teacher_teaches_class(class_id));

ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quiz_attempts_select_policy ON quiz_attempts;
CREATE POLICY quiz_attempts_select_policy ON quiz_attempts
  FOR SELECT USING (
    app_is_admin()
    OR student_id = app_current_user_id()
    OR app_is_parent_of(student_id)
    OR EXISTS (
      SELECT 1 FROM online_quizzes q
      WHERE q.id = quiz_attempts.quiz_id
        AND (q.created_by_teacher_id = app_current_user_id() OR app_teacher_teaches_class(q.class_id))
    )
  );
DROP POLICY IF EXISTS quiz_attempts_insert_policy ON quiz_attempts;
CREATE POLICY quiz_attempts_insert_policy ON quiz_attempts
  FOR INSERT WITH CHECK (
    app_is_admin() OR student_id = app_current_user_id()
  );

-- ----------------------------------------------------------------------------
-- 4. Private Communications & Notifications
-- ----------------------------------------------------------------------------
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notifications_select_policy ON notifications;
CREATE POLICY notifications_select_policy ON notifications
  FOR SELECT USING (
    app_is_admin()
    OR target_user_id = app_current_user_id()
    OR (target_user_id IS NULL AND (target_role = 'all' OR target_role = app_current_user_role()))
  );
DROP POLICY IF EXISTS notifications_update_policy ON notifications;
CREATE POLICY notifications_update_policy ON notifications
  FOR UPDATE USING (
    app_is_admin()
    OR target_user_id = app_current_user_id()
    OR (target_user_id IS NULL AND (target_role = 'all' OR target_role = app_current_user_role()))
  );
DROP POLICY IF EXISTS notifications_insert_policy ON notifications;
CREATE POLICY notifications_insert_policy ON notifications
  FOR INSERT WITH CHECK (app_is_teacher_or_admin());

ALTER TABLE parent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS parent_messages_select_policy ON parent_messages;
CREATE POLICY parent_messages_select_policy ON parent_messages
  FOR SELECT USING (
    app_is_admin()
    OR parent_id = app_current_user_id()
    OR recipient_teacher_id = app_current_user_id()
  );
DROP POLICY IF EXISTS parent_messages_insert_policy ON parent_messages;
CREATE POLICY parent_messages_insert_policy ON parent_messages
  FOR INSERT WITH CHECK (
    app_is_admin() OR (parent_id = app_current_user_id() AND app_is_parent_of(student_id))
  );
DROP POLICY IF EXISTS parent_messages_update_policy ON parent_messages;
CREATE POLICY parent_messages_update_policy ON parent_messages
  FOR UPDATE USING (
    app_is_admin() OR recipient_teacher_id = app_current_user_id()
  );

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS chat_messages_select_policy ON chat_messages;
CREATE POLICY chat_messages_select_policy ON chat_messages
  FOR SELECT USING (
    app_is_admin()
    OR sender_id = app_current_user_id()
    OR recipient_id = app_current_user_id()
  );
DROP POLICY IF EXISTS chat_messages_insert_policy ON chat_messages;
CREATE POLICY chat_messages_insert_policy ON chat_messages
  FOR INSERT WITH CHECK (
    sender_id = app_current_user_id()
  );
DROP POLICY IF EXISTS chat_messages_update_policy ON chat_messages;
CREATE POLICY chat_messages_update_policy ON chat_messages
  FOR UPDATE USING (recipient_id = app_current_user_id());

-- ----------------------------------------------------------------------------
-- 5. Administrative Operations & Audit Logs
-- ----------------------------------------------------------------------------
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS approval_requests_select_policy ON approval_requests;
CREATE POLICY approval_requests_select_policy ON approval_requests
  FOR SELECT USING (
    app_is_admin()
    OR app_teacher_teaches_class(class_id)
  );
DROP POLICY IF EXISTS approval_requests_write_policy ON approval_requests;
CREATE POLICY approval_requests_write_policy ON approval_requests
  FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());

ALTER TABLE teacher_substitutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_substitutions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS teacher_substitutions_select_policy ON teacher_substitutions;
CREATE POLICY teacher_substitutions_select_policy ON teacher_substitutions
  FOR SELECT USING (
    app_is_admin()
    OR absent_teacher_id = app_current_user_id()
    OR substitute_teacher_id = app_current_user_id()
    OR class_id = app_current_user_class_id()
    OR app_teacher_teaches_class(class_id)
  );
DROP POLICY IF EXISTS teacher_substitutions_write_policy ON teacher_substitutions;
CREATE POLICY teacher_substitutions_write_policy ON teacher_substitutions
  FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());

ALTER TABLE room_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_bookings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS room_bookings_select_policy ON room_bookings;
CREATE POLICY room_bookings_select_policy ON room_bookings
  FOR SELECT USING (
    app_is_admin()
    OR teacher_id = app_current_user_id()
    OR (app_current_user_role() = 'teacher' AND status = 'Təsdiqləndi')
  );
DROP POLICY IF EXISTS room_bookings_insert_policy ON room_bookings;
CREATE POLICY room_bookings_insert_policy ON room_bookings
  FOR INSERT WITH CHECK (
    app_is_admin() OR (app_current_user_role() = 'teacher' AND teacher_id = app_current_user_id())
  );
DROP POLICY IF EXISTS room_bookings_update_policy ON room_bookings;
CREATE POLICY room_bookings_update_policy ON room_bookings
  FOR UPDATE USING (app_is_admin());

ALTER TABLE director_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE director_appointments FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS director_appointments_select_policy ON director_appointments;
CREATE POLICY director_appointments_select_policy ON director_appointments
  FOR SELECT USING (app_is_admin() OR parent_id = app_current_user_id());
DROP POLICY IF EXISTS director_appointments_insert_policy ON director_appointments;
CREATE POLICY director_appointments_insert_policy ON director_appointments
  FOR INSERT WITH CHECK (app_is_admin() OR parent_id = app_current_user_id());
DROP POLICY IF EXISTS director_appointments_update_policy ON director_appointments;
CREATE POLICY director_appointments_update_policy ON director_appointments
  FOR UPDATE USING (app_is_admin());

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_logs_admin_select_policy ON audit_logs;
CREATE POLICY audit_logs_admin_select_policy ON audit_logs
  FOR SELECT USING (app_is_admin());
DROP POLICY IF EXISTS audit_logs_insert_policy ON audit_logs;
CREATE POLICY audit_logs_insert_policy ON audit_logs
  FOR INSERT WITH CHECK (app_is_teacher_or_admin());

-- ----------------------------------------------------------------------------
-- 6. Public School Catalog Tables (Read-Only Public, Admin-Only Write)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'school_classes',
    'bell_slots',
    'timetable_slots',
    'library_resources',
    'news_items',
    'honors_students',
    'olympiad_entries',
    'stem_projects'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_public_read ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_public_read ON %I FOR SELECT USING (true);', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_admin_write ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_admin_write ON %I FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());', tbl, tbl);
  END LOOP;
END $$;

COMMIT;
