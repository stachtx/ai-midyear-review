export type ISODateTime = string;
export type ISODate = string;

export type UserRole = 'manager' | 'employee';

export type RespondentRole = 'manager' | 'reviewee' | 'peer';

export type ReviewRespondentRole = 'manager' | 'reviewee';

export type ResponseStatus = 'draft' | 'in_progress' | 'submitted';

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: UserRole[];
  createdAt: ISODateTime;
}

export type FormType = 'performance_review' | 'peer_feedback';

export type QuestionType = 'text' | 'rating' | 'single-choice';

export type TemplateStatus = 'draft' | 'active' | 'archived';

export interface RatingScale {
  min: number;
  max: number;
  minLabel?: string;
  maxLabel?: string;
}

interface BaseFormQuestion {
  id: string;
  title: string;
  description?: string;
  respondents: RespondentRole[];
  required: boolean;
}

export type FormQuestion =
  | (BaseFormQuestion & {
      questionType: 'text';
    })
  | (BaseFormQuestion & {
      questionType: 'rating';
      ratingScale: RatingScale;
    })
  | (BaseFormQuestion & {
      questionType: 'single-choice';
      options: string[];
    });

export interface FormTemplate {
  id: string;
  name: string;
  description?: string;
  formType: FormType;
  status: TemplateStatus;
  version: number;
  questions: FormQuestion[];
  createdById: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type FormTemplateSnapshot = Pick<
  FormTemplate,
  'name' | 'description' | 'formType' | 'version' | 'questions'
>;

export interface FormSubmission {
  id: string;
  templateId: string;
  answers: FormAnswer[];
  submittedAt: string;
}

export type AssignmentStatus = 'draft' | 'published' | 'in_progress' | 'completed' | 'cancelled';

export interface ReviewAssignment {
  id: string;
  templateId: string;
  templateSnapshot: FormTemplateSnapshot;
  revieweeId: string;
  assignedById: string;
  status: AssignmentStatus;
  createdAt: ISODateTime;
  publishedAt: ISODateTime | null;
  dueDate?: ISODate;
  completedAt: ISODateTime | null;
  managerReviewSharedAt: ISODateTime | null;
}

export type FormAnswer =
  | {
      questionId: string;
      questionType: 'text';
      value: string;
    }
  | {
      questionId: string;
      questionType: 'rating';
      value: number;
    }
  | {
      questionId: string;
      questionType: 'single-choice';
      value: string;
    };

export interface ReviewResponse {
  id: string;
  reviewAssignmentId: string;
  respondentId: string;
  respondentRole: ReviewRespondentRole;
  status: ResponseStatus;
  answers: FormAnswer[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  submittedAt: ISODateTime | null;
}

export type FeedbackRequestStatus =
  'pending' | 'in_progress' | 'completed' | 'declined' | 'cancelled';

export interface FeedbackRequest {
  id: string;
  reviewAssignmentId: string;
  feedbackTemplateId: string;
  feedbackTemplateSnapshot: FormTemplateSnapshot;
  requestedById: string;
  respondentId: string;
  status: FeedbackRequestStatus;
  requestedAt: ISODateTime;
  dueDate?: ISODate;
  completedAt: ISODateTime | null;
}

export interface FeedbackResponse {
  id: string;
  feedbackRequestId: string;
  status: ResponseStatus;
  answers: FormAnswer[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  submittedAt: ISODateTime | null;
}

export type AiSummaryStatus = 'generated' | 'edited' | 'approved';

export interface AiSummarySources {
  managerResponseId: string | null;
  revieweeResponseId: string | null;
  feedbackResponseIds: string[];
}

export interface AiSummaryContent {
  overallSummary: string;
  achievements: string[];
  strengths: string[];
  developmentAreas: string[];
  futureGoals: string[];
}

export interface AiSummary {
  id: string;
  reviewAssignmentId: string;
  createdById: string;
  sources: AiSummarySources;
  content: AiSummaryContent;
  status: AiSummaryStatus;
  modelName?: string;
  generatedAt: ISODateTime;
  updatedAt: ISODateTime;
  approvedAt: ISODateTime | null;
  sharedAt: ISODateTime | null;
}

export type NotificationType =
  | 'review_published'
  | 'feedback_requested'
  | 'feedback_reminder'
  | 'manager_review_shared'
  | 'summary_shared';

export type NotificationResourceType = 'review_assignment' | 'feedback_request' | 'ai_summary';

export interface Notification {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  resourceType: NotificationResourceType;
  resourceId: string;
  isRead: boolean;
  createdAt: ISODateTime;
  readAt: ISODateTime | null;
}
