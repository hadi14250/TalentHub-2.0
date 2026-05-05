const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface FetchOptions extends RequestInit {
  token?: string;
}

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchApi<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { token, ...fetchOptions } = options;
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'An error occurred' }));
    throw new ApiError(response.status, error.message || 'An error occurred');
  }

  // Handle empty responses
  const text = await response.text();
  return text ? JSON.parse(text) : (null as T);
}

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    fetchApi<{ user: User; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (data: { email: string; password: string; firstName: string; lastName: string; role?: string }) =>
    fetchApi<{ user: User; accessToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getProfile: (token: string) =>
    fetchApi<User>('/auth/profile', { token }),
};

// Jobs API
export const jobsApi = {
  getAll: (token: string) =>
    fetchApi<Job[]>('/jobs', { token }),

  getById: (id: string, token: string) =>
    fetchApi<Job>(`/jobs/${id}`, { token }),

  create: (data: CreateJobDto, token: string) =>
    fetchApi<Job>('/jobs', {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  update: (id: string, data: Partial<CreateJobDto>, token: string) =>
    fetchApi<Job>(`/jobs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
    }),

  delete: (id: string, token: string) =>
    fetchApi<void>(`/jobs/${id}`, {
      method: 'DELETE',
      token,
    }),
};

// Questions API
export const questionsApi = {
  getByJob: (jobId: string, token: string) =>
    fetchApi<Question[]>(`/jobs/${jobId}/questions`, { token }),

  create: (jobId: string, data: CreateQuestionDto, token: string) =>
    fetchApi<Question>(`/jobs/${jobId}/questions`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  bulkCreate: (jobId: string, questions: CreateQuestionDto[], token: string) =>
    fetchApi<Question[]>(`/jobs/${jobId}/questions/bulk`, {
      method: 'POST',
      body: JSON.stringify({ questions }),
      token,
    }),

  update: (jobId: string, questionId: string, data: Partial<CreateQuestionDto>, token: string) =>
    fetchApi<Question>(`/jobs/${jobId}/questions/${questionId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
    }),

  delete: (jobId: string, questionId: string, token: string) =>
    fetchApi<void>(`/jobs/${jobId}/questions/${questionId}`, {
      method: 'DELETE',
      token,
    }),

  reorder: (jobId: string, questionIds: string[], token: string) =>
    fetchApi<Question[]>(`/jobs/${jobId}/questions/reorder`, {
      method: 'POST',
      body: JSON.stringify({ questionIds }),
      token,
    }),
};

// Candidates API
export const candidatesApi = {
  getByJob: (jobId: string, token: string, filters?: CandidateFilters) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.search) params.append('search', filters.search);
    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchApi<Candidate[]>(`/jobs/${jobId}/candidates${query}`, { token });
  },

  getById: (jobId: string, candidateId: string, token: string) =>
    fetchApi<Candidate>(`/jobs/${jobId}/candidates/${candidateId}`, { token }),

  create: (jobId: string, data: CreateCandidateDto, token: string) =>
    fetchApi<Candidate>(`/jobs/${jobId}/candidates`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  bulkCreate: (jobId: string, candidates: CreateCandidateDto[], token: string) =>
    fetchApi<Candidate[]>(`/jobs/${jobId}/candidates/bulk`, {
      method: 'POST',
      body: JSON.stringify({ candidates }),
      token,
    }),

  update: (jobId: string, candidateId: string, data: Partial<CreateCandidateDto>, token: string) =>
    fetchApi<Candidate>(`/jobs/${jobId}/candidates/${candidateId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
    }),

  updateStatus: (jobId: string, candidateId: string, status: CandidateStatus, token: string) =>
    fetchApi<Candidate>(`/jobs/${jobId}/candidates/${candidateId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      token,
    }),

  sendInvitation: (jobId: string, candidateId: string, token: string) =>
    fetchApi<{ invitationToken: string }>(`/jobs/${jobId}/candidates/${candidateId}/send-invitation`, {
      method: 'POST',
      token,
    }),

  getNavigation: async (jobId: string, candidateId: string, token: string): Promise<CandidateNavigation> => {
    const [next, previous] = await Promise.all([
      fetchApi<{ id: string } | null>(`/jobs/${jobId}/candidates/${candidateId}/next`, { token }).catch(() => null),
      fetchApi<{ id: string } | null>(`/jobs/${jobId}/candidates/${candidateId}/previous`, { token }).catch(() => null),
    ]);
    return {
      nextCandidateId: next?.id || null,
      previousCandidateId: previous?.id || null,
    };
  },
};

// Videos API
export const videosApi = {
  getByCandidate: (jobId: string, candidateId: string, token: string) =>
    fetchApi<CandidateVideo[]>(`/videos/candidate/${candidateId}`, { token }),

  getById: (videoId: string, token: string) =>
    fetchApi<CandidateVideo>(`/videos/${videoId}`, { token }),

  getStreamUrl: (videoId: string) =>
    `${API_BASE_URL}/videos/${videoId}/stream`,
};

// Reviews API
export const reviewsApi = {
  getByVideo: (videoId: string, token: string) =>
    fetchApi<VideoReview[]>(`/reviews/video/${videoId}`, { token }),

  create: (videoId: string, data: CreateReviewDto, token: string) =>
    fetchApi<VideoReview>(`/reviews`, {
      method: 'POST',
      body: JSON.stringify({ ...data, videoId }),
      token,
    }),

  update: (reviewId: string, data: Partial<CreateReviewDto>, token: string) =>
    fetchApi<VideoReview>(`/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
    }),

  delete: (reviewId: string, token: string) =>
    fetchApi<void>(`/reviews/${reviewId}`, {
      method: 'DELETE',
      token,
    }),
};

// Portal API (for candidates)
export const portalApi = {
  getCandidate: (token: string) =>
    fetchApi<PortalCandidateData>(`/portal/${token}`),

  submitVideo: async (invitationToken: string, questionId: string, videoBlob: Blob) => {
    const formData = new FormData();
    // Force the type to video/webm - browsers may not properly set blob type
    const videoFile = new File([videoBlob], 'video.webm', { type: 'video/webm' });
    formData.append('video', videoFile);
    formData.append('questionId', questionId);

    const response = await fetch(`${API_BASE_URL}/portal/${invitationToken}/videos`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Upload failed' }));
      throw new ApiError(response.status, error.message);
    }

    return response.json();
  },

  selectVideo: (invitationToken: string, videoId: string) =>
    fetchApi<CandidateVideo>(`/portal/${invitationToken}/videos/select`, {
      method: 'POST',
      body: JSON.stringify({ videoId }),
    }),

  completeInterview: (invitationToken: string) =>
    fetchApi<{ message: string }>(`/portal/${invitationToken}/complete`, {
      method: 'POST',
    }),
};

// Types
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'RECRUITER';
  createdAt: string;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  internalNotes?: string;
  welcomeMessage?: string;
  invitationEmailContent?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  recruiterId: string;
  recruiter?: User;
  questions?: Question[];
  _count?: {
    candidates: number;
    questions: number;
  };
}

export interface Question {
  id: string;
  questionText: string;
  extraDetails?: string;
  maxRecordingTime: number;
  thinkingTime: number;
  maxRetakes: number;
  orderIndex: number;
  jobId: string;
  createdAt: string;
}

export type CandidateStatus = 
  | 'PENDING'
  | 'SHORTLISTED'
  | 'REJECTED'
  | 'TALENT_POOL'
  | 'ON_HOLD';

export interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
  status: CandidateStatus;
  jobId: string;
  job?: Job;
  invitation?: CandidateInvitation;
  videos?: CandidateVideo[];
  createdAt: string;
  updatedAt: string;
  averageRating?: number;
}

export interface CandidateInvitation {
  id: string;
  token: string;
  status: 'PENDING' | 'SENT' | 'OPENED' | 'COMPLETED' | 'EXPIRED';
  sentAt?: string;
  openedAt?: string;
  completedAt?: string;
  expiresAt?: string;
  candidateId: string;
}

export interface CandidateVideo {
  id: string;
  videoUrl: string;
  duration?: number;
  isSelected: boolean;
  takeNumber: number;
  candidateId: string;
  questionId: string;
  question?: Question;
  reviews?: VideoReview[];
  createdAt: string;
}

export interface VideoReview {
  id: string;
  rating: number | null;
  comment?: string;
  videoId: string;
  reviewerId: string;
  reviewer?: User;
  parentId?: string | null;
  replies?: VideoReview[];
  createdAt: string;
}

export interface CandidateNavigation {
  previous: { id: string; firstName: string; lastName: string } | null;
  next: { id: string; firstName: string; lastName: string } | null;
}

export interface PortalCandidateData {
  candidate: Candidate & {
    job: Job & {
      questions: Question[];
    };
  };
  invitation: CandidateInvitation;
  videos: CandidateVideo[];
}

export interface CreateJobDto {
  title: string;
  description: string;
  internalNotes?: string;
  welcomeMessage?: string;
  invitationEmailContent?: string;
  isActive?: boolean;
}

export interface CreateQuestionDto {
  questionText: string;
  extraDetails?: string;
  maxRecordingTime?: number;
  thinkingTime?: number;
  maxRetakes?: number;
  orderIndex?: number;
}

export interface CreateCandidateDto {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
}

export interface CreateReviewDto {
  rating?: number;
  comment?: string;
  parentId?: string; // For replies
}

export interface CandidateFilters {
  status?: CandidateStatus;
  search?: string;
}

export { ApiError };
