'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { jobsApi, candidatesApi, Job, Candidate, CandidateStatus } from '@/lib/api';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Badge,
  Spinner,
  EmptyState,
  Input,
  Select,
  Modal,
} from '@/components/ui';
import { formatDate, getInitials } from '@/lib/utils';

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'TALENT_POOL', label: 'Talent Pool' },
  { value: 'ON_HOLD', label: 'On Hold' },
];

export default function JobDetailPage() {
  const params = useParams();
  const jobId = params.id as string;
  const { token } = useAuth();

  const [job, setJob] = useState<Job | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add candidate form
  const [newCandidate, setNewCandidate] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (token && jobId) {
      loadData();
    }
  }, [token, jobId]);

  useEffect(() => {
    if (token && jobId) {
      loadCandidates();
    }
  }, [token, jobId, statusFilter, search]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [jobData] = await Promise.all([
        jobsApi.getById(jobId, token!),
      ]);
      setJob(jobData);
      await loadCandidates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadCandidates = async () => {
    try {
      const data = await candidatesApi.getByJob(jobId, token!, {
        status: statusFilter as CandidateStatus | undefined,
        search: search || undefined,
      });
      setCandidates(data);
    } catch (err) {
      console.error('Failed to load candidates:', err);
    }
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdding(true);
    try {
      await candidatesApi.create(jobId, newCandidate, token!);
      setNewCandidate({ firstName: '', lastName: '', email: '', phone: '' });
      setShowAddModal(false);
      loadCandidates();
    } catch (err) {
      console.error('Failed to add candidate:', err);
    } finally {
      setIsAdding(false);
    }
  };

  const handleSendInvitation = async (candidateId: string) => {
    try {
      await candidatesApi.sendInvitation(jobId, candidateId, token!);
      loadCandidates();
    } catch (err) {
      console.error('Failed to send invitation:', err);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{error || 'Job not found'}</p>
        <Link href="/recruiter">
          <Button className="mt-4">Back to Jobs</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <Link href="/recruiter" className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Jobs
        </Link>
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
            <div className="flex items-center gap-3 mt-2">
              <Badge status={job.isActive ? 'COMPLETED' : 'PENDING'} />
              <span className="text-sm text-gray-500">
                {job.questions?.length || 0} questions
              </span>
              <span className="text-sm text-gray-500">
                {candidates.length} candidates
              </span>
            </div>
          </div>
          <Button onClick={() => setShowAddModal(true)}>
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Candidate
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex-1 max-w-xs">
          <Input
            placeholder="Search candidates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-48">
          <Select
            options={statusOptions}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          />
        </div>
      </div>

      {/* Candidates List */}
      {candidates.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <EmptyState
              icon={
                <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              }
              title="No candidates yet"
              description="Add candidates to start the screening process"
              action={
                <Button onClick={() => setShowAddModal(true)}>Add your first candidate</Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="divide-y divide-gray-200">
            {candidates.map((candidate) => (
              <div
                key={candidate.id}
                className="p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-sm font-medium text-gray-600">
                      {getInitials(candidate.firstName, candidate.lastName)}
                    </div>
                    <div>
                      <Link
                        href={`/recruiter/jobs/${jobId}/candidates/${candidate.id}`}
                        className="font-medium text-gray-900 hover:text-blue-600"
                      >
                        {candidate.firstName} {candidate.lastName}
                      </Link>
                      <p className="text-sm text-gray-500">{candidate.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge status={candidate.status} />
                    {candidate.averageRating && (
                      <div className="flex items-center gap-1 text-sm text-gray-600">
                        <svg className="w-4 h-4 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                        {candidate.averageRating.toFixed(1)}
                      </div>
                    )}
                    {candidate.invitation && (
                      <Badge status={candidate.invitation.status} />
                    )}
                    {(!candidate.invitation || candidate.invitation.status === 'PENDING') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.preventDefault();
                          handleSendInvitation(candidate.id);
                        }}
                      >
                        Send Invite
                      </Button>
                    )}
                    <Link href={`/recruiter/jobs/${jobId}/candidates/${candidate.id}`}>
                      <Button size="sm" variant="ghost">
                        View
                        <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Add Candidate Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Candidate"
      >
        <form onSubmit={handleAddCandidate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              value={newCandidate.firstName}
              onChange={(e) => setNewCandidate({ ...newCandidate, firstName: e.target.value })}
              required
            />
            <Input
              label="Last Name"
              value={newCandidate.lastName}
              onChange={(e) => setNewCandidate({ ...newCandidate, lastName: e.target.value })}
              required
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={newCandidate.email}
            onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
            required
          />
          <Input
            label="Phone (optional)"
            value={newCandidate.phone}
            onChange={(e) => setNewCandidate({ ...newCandidate, phone: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isAdding}>
              Add Candidate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
