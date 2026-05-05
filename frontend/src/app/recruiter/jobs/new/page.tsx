'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { jobsApi, questionsApi, CreateQuestionDto } from '@/lib/api';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Textarea,
} from '@/components/ui';

interface QuestionFormData extends CreateQuestionDto {
  id: string;
}

export default function CreateJobPage() {
  const { token } = useAuth();
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Job form data
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState(
    'Welcome to your video interview!\n\nWe\'re excited to learn more about you. This interview consists of a few short questions that will help us understand your experience and skills.\n\nTake your time to think through each question. There\'s no right or wrong answer—we want to hear your authentic thoughts.\n\nGood luck! 🚀'
  );

  // Questions
  const [questions, setQuestions] = useState<QuestionFormData[]>([
    {
      id: crypto.randomUUID(),
      questionText: '',
      extraDetails: '',
      maxRecordingTime: 120,
      thinkingTime: 30,
      maxRetakes: 2,
    },
  ]);

  const addQuestion = () => {
    setQuestions([
      ...questions,
      {
        id: crypto.randomUUID(),
        questionText: '',
        extraDetails: '',
        maxRecordingTime: 120,
        thinkingTime: 30,
        maxRetakes: 2,
      },
    ]);
  };

  const removeQuestion = (id: string) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((q) => q.id !== id));
  };

  const updateQuestion = (id: string, updates: Partial<QuestionFormData>) => {
    setQuestions(
      questions.map((q) => (q.id === id ? { ...q, ...updates } : q))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      // Create job
      const job = await jobsApi.create(
        {
          title,
          description,
          internalNotes,
          welcomeMessage,
          isActive: true,
        },
        token!
      );

      // Create questions
      const validQuestions = questions.filter((q) => q.questionText.trim());
      if (validQuestions.length > 0) {
        await questionsApi.bulkCreate(
          job.id,
          validQuestions.map((q, index) => ({
            questionText: q.questionText,
            extraDetails: q.extraDetails,
            maxRecordingTime: q.maxRecordingTime,
            thinkingTime: q.thinkingTime,
            maxRetakes: q.maxRetakes,
            orderIndex: index,
          })),
          token!
        );
      }

      router.push(`/recruiter/jobs/${job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create job');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <Link
          href="/recruiter"
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Jobs
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Create New Job</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Basic Info */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-gray-900">Job Details</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Job Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Senior Software Engineer"
              required
            />
            <Textarea
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the role, responsibilities, and requirements..."
              rows={5}
              required
            />
            <Textarea
              label="Internal Notes (only visible to recruiters)"
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Any internal notes about this position..."
              rows={3}
            />
          </CardContent>
        </Card>

        {/* Welcome Message */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-gray-900">Welcome Message</h2>
            <p className="text-sm text-gray-500">
              This message will be shown to candidates before they start the interview.
            </p>
          </CardHeader>
          <CardContent>
            <Textarea
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              rows={6}
            />
          </CardContent>
        </Card>

        {/* Questions */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">Interview Questions</h2>
                <p className="text-sm text-gray-500">
                  Add questions for candidates to answer via video.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Question
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {questions.map((question, index) => (
                <div
                  key={question.id}
                  className="relative border border-gray-200 rounded-lg p-4"
                >
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(question.id)}
                      className="absolute top-2 right-2 text-gray-400 hover:text-red-500"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}

                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs">
                        {index + 1}
                      </span>
                      Question {index + 1}
                    </div>

                    <Input
                      label="Question"
                      value={question.questionText}
                      onChange={(e) =>
                        updateQuestion(question.id, { questionText: e.target.value })
                      }
                      placeholder="Enter your question..."
                      required
                    />

                    <Textarea
                      label="Additional Details (optional)"
                      value={question.extraDetails || ''}
                      onChange={(e) =>
                        updateQuestion(question.id, { extraDetails: e.target.value })
                      }
                      placeholder="Provide more context or guidance for the candidate..."
                      rows={2}
                    />

                    <div className="grid grid-cols-3 gap-4">
                      <Input
                        type="number"
                        label="Max Recording (seconds)"
                        value={question.maxRecordingTime}
                        onChange={(e) =>
                          updateQuestion(question.id, {
                            maxRecordingTime: parseInt(e.target.value) || 120,
                          })
                        }
                        min={30}
                        max={600}
                      />
                      <Input
                        type="number"
                        label="Think Time (seconds)"
                        value={question.thinkingTime}
                        onChange={(e) =>
                          updateQuestion(question.id, {
                            thinkingTime: parseInt(e.target.value) || 30,
                          })
                        }
                        min={0}
                        max={120}
                      />
                      <Input
                        type="number"
                        label="Max Retakes"
                        value={question.maxRetakes}
                        onChange={(e) =>
                          updateQuestion(question.id, {
                            maxRetakes: parseInt(e.target.value) || 2,
                          })
                        }
                        min={0}
                        max={5}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex justify-end gap-4">
          <Link href="/recruiter">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" isLoading={isSubmitting}>
            Create Job
          </Button>
        </div>
      </form>
    </div>
  );
}
