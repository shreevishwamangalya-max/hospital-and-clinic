-- Reject multiple active bookings for an identical doctor and start time.
CREATE UNIQUE INDEX IF NOT EXISTS appointments_active_slot ON appointments(hospital_id,lower(trim(doctor_name)),starts_at) WHERE status NOT IN ('cancelled','completed');
