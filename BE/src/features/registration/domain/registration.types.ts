export interface AcademicTermDoc {
  term_id: string;
  title_ar: string;
  academic_year: string;
  is_active: boolean;
  registration_window_open: boolean;
  add_drop_window_open: boolean;
  max_credits: number;
  max_swaps_per_course: number;
  is_synthetic_demo: boolean;
}

export interface CourseDoc {
  course_id: string;
  course_code: string;
  title_ar: string;
  credits: number;
  year_level: number;
  prerequisite_codes: string[];
  description_ar: string;
}

export interface CourseSectionDoc {
  section_id: string;
  term_id: string;
  course_code: string;
  section_label: string;
  instructor_name_ar: string;
  room_code: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  capacity: number;
  enrolled_count: number;
  status: 'OPEN' | 'CLOSED';
}

export interface PassedCourseDoc {
  user_id: string;
  course_code: string;
  passed_term_id: string;
}

export interface CourseEnrollmentDoc {
  enrollment_id: string;
  term_id: string;
  user_id: string;
  course_code: string;
  section_id: string;
  status: 'ENROLLED' | 'DROPPED';
  swap_count: number;
  created_at: Date;
  updated_at: Date;
}

export interface IdempotencyRecordDoc {
  key: string;
  user_id: string;
  operation: string;
  response_json: unknown;
  created_at: Date;
}

export interface SectionView {
  sectionId: string;
  courseCode: string;
  sectionLabel: string;
  instructorNameAr: string;
  roomCode: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  capacity: number;
  enrolledCount: number;
  availableSeats: number;
  status: 'OPEN' | 'CLOSED';
  hasTimeConflict: boolean;
  conflictWithCourse: string | null;
  isCurrentEnrollment: boolean;
  canEnroll: boolean;
  ineligibilityReason: string | null;
}

export interface CourseCatalogItemView {
  courseCode: string;
  titleAr: string;
  credits: number;
  yearLevel: number;
  prerequisiteCodes: string[];
  descriptionAr: string;
  alreadyPassed: boolean;
  currentlyEnrolled: boolean;
  enrolledSectionId: string | null;
  enrolledEnrollmentId: string | null;
  swapCount: number;
  eligible: boolean;
  reasons: string[];
  sections: SectionView[];
}

export interface ActiveEnrollmentView {
  enrollmentId: string;
  courseCode: string;
  courseTitleAr: string;
  credits: number;
  sectionId: string;
  sectionLabel: string;
  instructorNameAr: string;
  roomCode: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  swapCount: number;
  maxSwaps: number;
}
