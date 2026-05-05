'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import {
  candidatesApi,
  videosApi,
  reviewsApi,
  Candidate,
  CandidateVideo,
  CandidateNavigation,
  CandidateStatus,
  VideoReview,
} from '@/lib/api';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Badge,
  Spinner,
  Textarea,
  Select,
  StarRating,
} from '@/components/ui';
import { formatDate, getInitials, formatDuration } from '@/lib/utils';

const statusOptions = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'TALENT_POOL', label: 'Talent Pool' },
  { value: 'ON_HOLD', label: 'On Hold' },
];

// Component to render a single review/reply item
interface ReviewItemProps {
  review: VideoReview;
  onReply: (id: string) => void;
  onSubmitReply: (parentId: string, comment: string) => Promise<void>;
  onCancelReply: () => void;
  replyingToId: string | null;
  isSubmitting: boolean;
  getInitials: (first: string, last: string) => string;
  formatDate: (date: string) => string;
  isReply?: boolean;
}

function ReviewItem({ 
  review, 
  onReply, 
  onSubmitReply,
  onCancelReply,
  replyingToId,
  isSubmitting,
  getInitials, 
  formatDate, 
  isReply = false 
}: ReviewItemProps) {
  const [replyText, setReplyText] = useState('');
  const isReplyingToThis = replyingToId === review.id;

  const handleSubmit = async () => {
    if (!replyText.trim()) return;
    await onSubmitReply(review.id, replyText);
    setReplyText('');
  };

  return (
    <div className={`${isReply ? 'ml-10' : ''}`}>
      <div className="flex gap-3">
        <div className={`${isReply ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs'} rounded-full bg-gray-200 flex items-center justify-center font-medium text-gray-600 flex-shrink-0`}>
          {review.reviewer
            ? getInitials(review.reviewer.firstName, review.reviewer.lastName)
            : '??'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`font-medium text-gray-900 ${isReply ? 'text-sm' : ''}`}>
              {review.reviewer?.firstName} {review.reviewer?.lastName}
            </span>
            {review.rating && review.rating > 0 && (
              <StarRating rating={review.rating} size="sm" readOnly />
            )}
            <span className="text-xs text-gray-400">{formatDate(review.createdAt)}</span>
          </div>
          {review.comment && (
            <p className={`text-gray-600 mt-1 ${isReply ? 'text-sm' : ''}`}>{review.comment}</p>
          )}
          {!isReplyingToThis && (
            <button
              onClick={() => onReply(review.id)}
              className="text-xs text-blue-600 hover:text-blue-800 mt-1"
            >
              Reply
            </button>
          )}
          
          {/* Inline reply form */}
          {isReplyingToThis && (
            <div className="mt-3 space-y-2">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write your reply..."
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                rows={2}
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !replyText.trim()}
                  className="px-3 py-1 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Posting...' : 'Post Reply'}
                </button>
                <button
                  onClick={() => {
                    setReplyText('');
                    onCancelReply();
                  }}
                  className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded hover:bg-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Flatten all nested replies into a single array
function flattenReplies(review: VideoReview): VideoReview[] {
  const replies: VideoReview[] = [];
  
  function collectReplies(r: VideoReview) {
    if (r.replies) {
      for (const reply of r.replies) {
        replies.push(reply);
        collectReplies(reply);
      }
    }
  }
  
  collectReplies(review);
  return replies;
}

// Component to render a top-level review with all its replies flattened
interface ReviewThreadProps {
  review: VideoReview;
  onReply: (id: string) => void;
  onSubmitReply: (parentId: string, comment: string) => Promise<void>;
  onCancelReply: () => void;
  replyingToId: string | null;
  isSubmitting: boolean;
  getInitials: (first: string, last: string) => string;
  formatDate: (date: string) => string;
}

function ReviewThread({ review, onReply, onSubmitReply, onCancelReply, replyingToId, isSubmitting, getInitials, formatDate }: ReviewThreadProps) {
  const allReplies = flattenReplies(review);
  
  return (
    <div className="space-y-3">
      {/* Top-level review */}
      <ReviewItem
        review={review}
        onReply={onReply}
        onSubmitReply={onSubmitReply}
        onCancelReply={onCancelReply}
        replyingToId={replyingToId}
        isSubmitting={isSubmitting}
        getInitials={getInitials}
        formatDate={formatDate}
        isReply={false}
      />
      
      {/* All replies at the same indentation */}
      {allReplies.map((reply) => (
        <ReviewItem
          key={reply.id}
          review={reply}
          onReply={onReply}
          onSubmitReply={onSubmitReply}
          onCancelReply={onCancelReply}
          replyingToId={replyingToId}
          isSubmitting={isSubmitting}
          getInitials={getInitials}
          formatDate={formatDate}
          isReply={true}
        />
      ))}
    </div>
  );
}

export default function CandidateReviewPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.id as string;
  const candidateId = params.candidateId as string;
  const { token, user } = useAuth();

  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [videos, setVideos] = useState<CandidateVideo[]>([]);
  const [navigation, setNavigation] = useState<CandidateNavigation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<VideoReview[]>([]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (token && jobId && candidateId) {
      loadData();
    }
  }, [token, jobId, candidateId]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [candidateData, videosData, navData] = await Promise.all([
        candidatesApi.getById(jobId, candidateId, token!),
        videosApi.getByCandidate(jobId, candidateId, token!),
        candidatesApi.getNavigation(jobId, candidateId, token!),
      ]);
      setCandidate(candidateData);
      setVideos(videosData);
      setNavigation(navData);

      // Select first video if available
      const selectedVideos = videosData.filter((v) => v.isSelected);
      if (selectedVideos.length > 0) {
        setSelectedVideoId(selectedVideos[0].id);
      } else if (videosData.length > 0) {
        setSelectedVideoId(videosData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (status: CandidateStatus) => {
    try {
      await candidatesApi.updateStatus(jobId, candidateId, status, token!);
      setCandidate((prev) => prev ? { ...prev, status } : null);
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const loadReviews = async (videoId: string) => {
    try {
      const reviewsData = await reviewsApi.getByVideo(videoId, token!);
      setReviews(reviewsData);
    } catch (err) {
      console.error('Failed to load reviews:', err);
      setReviews([]);
    }
  };

  useEffect(() => {
    if (selectedVideoId && token) {
      loadReviews(selectedVideoId);
    } else {
      setReviews([]);
    }
  }, [selectedVideoId, token]);

  const handleSubmitReview = async () => {
    if (!selectedVideoId || (!replyingTo && rating === 0)) return;
    if (!comment.trim()) return;

    setIsSubmitting(true);
    try {
      await reviewsApi.create(
        selectedVideoId,
        {
          rating: replyingTo ? undefined : rating,
          comment,
          parentId: replyingTo || undefined,
        },
        token!
      );
      setRating(0);
      setComment('');
      setReplyingTo(null);
      // Reload reviews
      await loadReviews(selectedVideoId);
    } catch (err) {
      console.error('Failed to submit review:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelReply = () => {
    setReplyingTo(null);
    setComment('');
  };

  const handleInlineReply = async (parentId: string, replyComment: string) => {
    if (!selectedVideoId || !replyComment.trim()) return;

    setIsSubmitting(true);
    try {
      await reviewsApi.create(
        selectedVideoId,
        {
          comment: replyComment,
          parentId,
        },
        token!
      );
      setReplyingTo(null);
      // Reload reviews
      await loadReviews(selectedVideoId);
    } catch (err) {
      console.error('Failed to submit reply:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const navigateToCandidate = (id: string) => {
    router.push(`/recruiter/jobs/${jobId}/candidates/${id}`);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !candidate) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{error || 'Candidate not found'}</p>
        <Link href={`/recruiter/jobs/${jobId}`}>
          <Button className="mt-4">Back to Job</Button>
        </Link>
      </div>
    );
  }

  const selectedVideo = videos.find((v) => v.id === selectedVideoId);
  const selectedVideos = videos.filter((v) => v.isSelected);

  // Group videos by question
  const videosByQuestion = selectedVideos.reduce((acc, video) => {
    const questionId = video.questionId;
    if (!acc[questionId]) {
      acc[questionId] = [];
    }
    acc[questionId].push(video);
    return acc;
  }, {} as Record<string, CandidateVideo[]>);

  return (
    <div>
      {/* Header with navigation */}
      <div className="mb-6">
        <Link
          href={`/recruiter/jobs/${jobId}`}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Candidates
        </Link>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gray-200 flex items-center justify-center text-xl font-medium text-gray-600">
              {getInitials(candidate.firstName, candidate.lastName)}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {candidate.firstName} {candidate.lastName}
              </h1>
              <p className="text-sm text-gray-500">{candidate.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {navigation?.previous && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigateToCandidate(navigation.previous!.id)}
              >
                <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Previous
              </Button>
            )}
            {navigation?.next && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigateToCandidate(navigation.next!.id)}
              >
                Next
                <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Video Player */}
        <div className="col-span-2 space-y-4">
          <Card>
            <CardContent className="p-0">
              {selectedVideo ? (
                <div>
                  <div className="aspect-video bg-black rounded-t-lg overflow-hidden">
                    <video
                      key={selectedVideo.id}
                      src={videosApi.getStreamUrl(selectedVideo.id)}
                      controls
                      className="w-full h-full"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium text-gray-900">
                      {selectedVideo.question?.questionText}
                    </h3>
                    {selectedVideo.question?.extraDetails && (
                      <p className="text-sm text-gray-500 mt-1">
                        {selectedVideo.question.extraDetails}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center">
                  <div className="text-center text-gray-500">
                    <svg className="w-12 h-12 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <p>No videos submitted yet</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Video Thumbnails */}
          {selectedVideos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {selectedVideos.map((video, index) => (
                <button
                  key={video.id}
                  onClick={() => setSelectedVideoId(video.id)}
                  className={`flex-shrink-0 p-2 rounded-lg border-2 transition-colors ${
                    selectedVideoId === video.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="w-24 text-xs text-center">
                    <p className="font-medium text-gray-900">Q{index + 1}</p>
                    <p className="text-gray-500 truncate">{video.question?.questionText?.substring(0, 20)}...</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Add Review */}
          {selectedVideo && (
            <Card>
              <CardHeader>
                <h3 className="font-medium text-gray-900">Add Your Review</h3>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Rating
                  </label>
                  <StarRating rating={rating} onChange={setRating} size="lg" />
                </div>
                <Textarea
                  label="Comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add your feedback..."
                  rows={3}
                />
                <Button
                  onClick={handleSubmitReview}
                  isLoading={isSubmitting}
                  disabled={rating === 0}
                >
                  Submit Review
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Existing Reviews */}
          {reviews.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-medium text-gray-900">Reviews ({reviews.length})</h3>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <ReviewThread
                      key={review.id}
                      review={review}
                      onReply={(id) => setReplyingTo(id)}
                      onSubmitReply={handleInlineReply}
                      onCancelReply={handleCancelReply}
                      replyingToId={replyingTo}
                      isSubmitting={isSubmitting}
                      getInitials={getInitials}
                      formatDate={formatDate}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <h3 className="font-medium text-gray-900">Candidate Status</h3>
            </CardHeader>
            <CardContent>
              <Select
                options={statusOptions}
                value={candidate.status}
                onChange={(e) => handleStatusChange(e.target.value as CandidateStatus)}
              />
            </CardContent>
          </Card>

          {/* Details Card */}
          <Card>
            <CardHeader>
              <h3 className="font-medium text-gray-900">Details</h3>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <span className="text-gray-500">Email:</span>
                <p className="text-gray-900">{candidate.email}</p>
              </div>
              {candidate.phone && (
                <div>
                  <span className="text-gray-500">Phone:</span>
                  <p className="text-gray-900">{candidate.phone}</p>
                </div>
              )}
              <div>
                <span className="text-gray-500">Applied:</span>
                <p className="text-gray-900">{formatDate(candidate.createdAt)}</p>
              </div>
              {candidate.invitation && (
                <div>
                  <span className="text-gray-500">Invitation Status:</span>
                  <div className="mt-1">
                    <Badge status={candidate.invitation.status} />
                  </div>
                </div>
              )}
              {candidate.averageRating && (
                <div>
                  <span className="text-gray-500">Average Rating:</span>
                  <div className="flex items-center gap-2 mt-1">
                    <StarRating rating={Math.round(candidate.averageRating)} size="sm" readOnly />
                    <span className="text-gray-900">{candidate.averageRating.toFixed(1)}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <h3 className="font-medium text-gray-900">Quick Actions</h3>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => handleStatusChange('SHORTLISTED')}
              >
                <svg className="w-4 h-4 mr-2 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Shortlist Candidate
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => handleStatusChange('REJECTED')}
              >
                <svg className="w-4 h-4 mr-2 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Reject Candidate
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
