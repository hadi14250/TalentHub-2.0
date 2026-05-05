'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { portalApi, PortalCandidateData, CandidateVideo, Question } from '@/lib/api';
import { Button, Card, CardContent, Spinner } from '@/components/ui';
import { formatDuration } from '@/lib/utils';

type PortalStep = 'welcome' | 'question' | 'completed';

interface VideoTake {
  id: number;
  blob: Blob;
  url: string;
}

export default function CandidatePortalPage() {
  const params = useParams();
  const token = params.token as string;

  const [data, setData] = useState<PortalCandidateData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState<PortalStep>('welcome');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [thinkingTimeLeft, setThinkingTimeLeft] = useState(0);
  const [recordingTimeLeft, setRecordingTimeLeft] = useState(0);
  const [videoTakes, setVideoTakes] = useState<VideoTake[]>([]);
  const [selectedTakeIndex, setSelectedTakeIndex] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const playbackVideoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const thinkingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadData();
    return () => {
      // Cleanup camera on unmount
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      // Cleanup intervals
      if (thinkingIntervalRef.current) {
        clearInterval(thinkingIntervalRef.current);
      }
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
  }, [token]);

  // Attach stream to video element when both are available
  useEffect(() => {
    if (step === 'question' && isCameraReady && streamRef.current && videoRef.current && selectedTakeIndex === null) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // Autoplay may be blocked
      });
    }
  }, [step, isCameraReady, selectedTakeIndex]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const result = await portalApi.getCandidate(token);
      setData(result);

      // Check if already completed
      if (result.invitation.status === 'COMPLETED') {
        setStep('completed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired invitation');
    } finally {
      setIsLoading(false);
    }
  };

  const currentQuestion: Question | undefined = data?.candidate.job.questions[currentQuestionIndex];

  const getVideosForQuestion = (questionId: string): CandidateVideo[] => {
    return data?.videos.filter((v) => v.questionId === questionId) || [];
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' },
        audio: true,
      });
      streamRef.current = stream;
      setIsCameraReady(true);
    } catch (err) {
      setError('Unable to access camera. Please ensure camera permissions are granted.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraReady(false);
  };

  const startThinkingTime = () => {
    if (!currentQuestion) return;

    // Clear any existing intervals
    if (thinkingIntervalRef.current) {
      clearInterval(thinkingIntervalRef.current);
    }
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
    }

    setIsThinking(true);
    setThinkingTimeLeft(currentQuestion.thinkingTime);

    thinkingIntervalRef.current = setInterval(() => {
      setThinkingTimeLeft((prev) => {
        if (prev <= 1) {
          if (thinkingIntervalRef.current) {
            clearInterval(thinkingIntervalRef.current);
            thinkingIntervalRef.current = null;
          }
          setIsThinking(false);
          startRecording();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const startRecording = async () => {
    if (!streamRef.current || !currentQuestion) return;

    // Clear any existing recording interval
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }

    // Reset chunks array completely
    chunksRef.current = [];
    
    // Clear selection to show camera preview
    setSelectedTakeIndex(null);

    // Check for supported mime types
    let mimeType = 'video/webm;codecs=vp9,opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/webm;codecs=vp8,opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm';
      }
    }

    const mediaRecorder = new MediaRecorder(streamRef.current, { mimeType });

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      // Copy chunks to local variable immediately to avoid race conditions
      const recordedChunks = [...chunksRef.current];
      
      if (recordedChunks.length === 0) {
        console.error('No video data collected');
        return;
      }
      
      // Create blob with explicit type
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      
      // Verify the blob looks valid (should have reasonable size)
      console.log('Recording complete:', {
        chunks: recordedChunks.length,
        blobSize: blob.size,
        blobType: blob.type,
      });
      
      if (blob.size < 1000) {
        console.error('Video blob is suspiciously small:', blob.size);
        return;
      }
      
      const url = URL.createObjectURL(blob);
      
      // Add to takes array and select the new take
      const newTake: VideoTake = {
        id: Date.now(),
        blob,
        url,
      };
      setVideoTakes(prev => {
        const newTakes = [...prev, newTake];
        setSelectedTakeIndex(newTakes.length - 1); // Select the newest take
        return newTakes;
      });
    };

    mediaRecorderRef.current = mediaRecorder;
    // Start recording - use small timeslice to capture data frequently
    mediaRecorder.start(100);
    setIsRecording(true);
    setRecordingTimeLeft(currentQuestion.maxRecordingTime);

    recordingIntervalRef.current = setInterval(() => {
      setRecordingTimeLeft((prev) => {
        if (prev <= 1) {
          if (recordingIntervalRef.current) {
            clearInterval(recordingIntervalRef.current);
            recordingIntervalRef.current = null;
          }
          stopRecording();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const stopRecording = () => {
    // Clear the recording interval
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      // Request any remaining data before stopping
      mediaRecorderRef.current.requestData();
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleRetake = () => {
    if (!currentQuestion) return;
    // Check if we can still retake (maxRetakes is total retakes allowed)
    if (videoTakes.length > currentQuestion.maxRetakes) return;

    // Clear selection to show camera, keep old takes visible
    setSelectedTakeIndex(null);
    startThinkingTime();
  };

  const handleSubmitVideo = async () => {
    if (selectedTakeIndex === null || !currentQuestion) return;
    const selectedTake = videoTakes[selectedTakeIndex];
    if (!selectedTake) return;

    setIsUploading(true);
    try {
      const uploadedVideo = await portalApi.submitVideo(token, currentQuestion.id, selectedTake.blob);
      
      // Select this video
      await portalApi.selectVideo(token, uploadedVideo.id);
      
      // Reload data to get updated videos
      await loadData();

      // Move to next question or complete
      if (currentQuestionIndex < (data?.candidate.job.questions.length || 0) - 1) {
        // Revoke all take URLs to free memory
        videoTakes.forEach(take => URL.revokeObjectURL(take.url));
        setVideoTakes([]);
        setSelectedTakeIndex(null);
        setCurrentQuestionIndex((prev) => prev + 1);
      } else {
        // All questions answered
        await portalApi.completeInterview(token);
        setStep('completed');
        stopCamera();
        // Cleanup
        videoTakes.forEach(take => URL.revokeObjectURL(take.url));
        setVideoTakes([]);
      }
    } catch (err) {
      console.error('Failed to upload video:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleStartInterview = async () => {
    await startCamera();
    setStep('question');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="text-center py-12">
            <svg
              className="w-16 h-16 text-red-400 mx-auto mb-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <h1 className="text-xl font-semibold text-gray-900 mb-2">
              Invitation Not Found
            </h1>
            <p className="text-gray-500">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data) return null;

  const { candidate, invitation } = data;
  const { job } = candidate;

  // Welcome Screen
  if (step === 'welcome') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="max-w-2xl w-full">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 mb-4">
                <svg
                  className="w-8 h-8 text-blue-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{job.title}</h1>
              <p className="text-gray-500">Video Interview</p>
            </div>

            <div className="prose prose-gray max-w-none mb-8">
              <div className="bg-gray-50 rounded-lg p-6 whitespace-pre-wrap text-gray-700">
                {job.welcomeMessage || `Welcome, ${candidate.firstName}! We're excited to learn more about you through this video interview.`}
              </div>
            </div>

            <div className="bg-blue-50 rounded-lg p-4 mb-8">
              <h3 className="font-medium text-blue-900 mb-2">Before you begin:</h3>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Ensure you have a stable internet connection</li>
                <li>• Find a quiet, well-lit space</li>
                <li>• Allow camera and microphone access when prompted</li>
                <li>• You will have {job.questions?.length || 0} questions to answer</li>
              </ul>
            </div>

            <Button onClick={handleStartInterview} className="w-full" size="lg">
              Start Interview
              <svg
                className="w-5 h-5 ml-2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Completed Screen
  if (step === 'completed') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 mb-6">
              <svg
                className="w-10 h-10 text-green-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Interview Complete!
            </h1>
            <p className="text-gray-500 mb-6">
              Thank you for completing your video interview, {candidate.firstName}. We've received
              your responses and will be in touch soon.
            </p>
            <div className="text-sm text-gray-400">
              You can safely close this page now.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Question/Recording Screen
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 py-4 px-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-400">{job.title}</p>
            <p className="font-medium">
              Question {currentQuestionIndex + 1} of {job.questions?.length || 0}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {isThinking && (
              <div className="text-yellow-400 flex items-center gap-2">
                <svg className="w-5 h-5 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                </svg>
                Think time: {formatDuration(thinkingTimeLeft)}
              </div>
            )}
            {isRecording && (
              <div className="text-red-400 flex items-center gap-2">
                <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                Recording: {formatDuration(recordingTimeLeft)}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto py-8 px-6">
        {/* Question */}
        <div className="mb-6">
          <h2 className="text-2xl font-semibold mb-2">{currentQuestion?.questionText}</h2>
          {currentQuestion?.extraDetails && (
            <p className="text-gray-400">{currentQuestion.extraDetails}</p>
          )}
        </div>

        <div className="flex gap-6">
          {/* Main Video Preview/Playback */}
          <div className="flex-1">
            <div className="relative mb-6">
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                {selectedTakeIndex !== null && videoTakes[selectedTakeIndex] ? (
                  <video
                    key={videoTakes[selectedTakeIndex].url}
                    ref={playbackVideoRef}
                    src={videoTakes[selectedTakeIndex].url}
                    controls
                    playsInline
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover transform scale-x-[-1]"
                  />
                )}
              </div>

              {/* Recording indicator overlay */}
              {isRecording && (
                <div className="absolute top-4 left-4 bg-red-600 px-3 py-1 rounded-full flex items-center gap-2">
                  <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  <span className="text-sm font-medium">REC</span>
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4">
              {!isRecording && videoTakes.length === 0 && !isThinking && (
                <Button onClick={startThinkingTime} size="lg">
                  <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Start Recording
                </Button>
              )}

              {isThinking && (
                <div className="text-center">
                  <p className="text-lg text-yellow-400 mb-2">Prepare your answer...</p>
                  <p className="text-4xl font-bold">{thinkingTimeLeft}</p>
                  <Button variant="ghost" onClick={() => {
                    if (thinkingIntervalRef.current) {
                      clearInterval(thinkingIntervalRef.current);
                      thinkingIntervalRef.current = null;
                    }
                    setIsThinking(false);
                    startRecording();
                  }} className="mt-4">
                    Skip thinking time
                  </Button>
                </div>
              )}

              {isRecording && (
                <Button onClick={stopRecording} variant="danger" size="lg">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <rect x="6" y="6" width="8" height="8" rx="1" />
                  </svg>
                  Stop Recording
                </Button>
              )}

              {videoTakes.length > 0 && !isRecording && !isThinking && (
                <div className="flex items-center gap-4">
                  {videoTakes.length <= (currentQuestion?.maxRetakes || 0) && (
                    <Button onClick={handleRetake} variant="outline" size="lg">
                      <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Retake ({(currentQuestion?.maxRetakes || 0) - videoTakes.length + 1} left)
                    </Button>
                  )}
                  <Button 
                    onClick={handleSubmitVideo} 
                    size="lg" 
                    isLoading={isUploading}
                    disabled={selectedTakeIndex === null}
                  >
                    {currentQuestionIndex < (job.questions?.length || 0) - 1 ? (
                      <>
                        Submit & Next
                        <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                        </svg>
                      </>
                    ) : (
                      <>
                        Submit & Complete
                        <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Takes Panel (Right Side) */}
          {videoTakes.length > 0 && (
            <div className="w-64 flex-shrink-0">
              <h3 className="text-sm font-medium text-gray-400 mb-3">Your Takes</h3>
              <div className="space-y-3">
                {videoTakes.map((take, index) => (
                  <div
                    key={take.id}
                    onClick={() => setSelectedTakeIndex(index)}
                    className={`cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                      selectedTakeIndex === index
                        ? 'border-blue-500 ring-2 ring-blue-500/30'
                        : 'border-gray-700 hover:border-gray-600'
                    }`}
                  >
                    <div className="aspect-video bg-gray-800 relative">
                      <video
                        src={take.url}
                        className="w-full h-full object-cover"
                        muted
                        onMouseEnter={(e) => e.currentTarget.play()}
                        onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0; }}
                      />
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                        <p className="text-xs font-medium">Take {index + 1}</p>
                      </div>
                      {selectedTakeIndex === index && (
                        <div className="absolute top-2 right-2 bg-blue-500 rounded-full p-1">
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-8">
          <div className="flex gap-2">
            {job.questions?.map((_, index) => (
              <div
                key={index}
                className={`flex-1 h-1 rounded-full ${
                  index < currentQuestionIndex
                    ? 'bg-green-500'
                    : index === currentQuestionIndex
                    ? 'bg-blue-500'
                    : 'bg-gray-700'
                }`}
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
