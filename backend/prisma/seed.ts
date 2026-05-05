import { PrismaClient, Role, CandidateStatus, InvitationStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Clean existing data
  await prisma.videoReview.deleteMany();
  await prisma.candidateVideo.deleteMany();
  await prisma.candidateStatusHistory.deleteMany();
  await prisma.candidateInvitation.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.question.deleteMany();
  await prisma.job.deleteMany();
  await prisma.shareLink.deleteMany();
  await prisma.user.deleteMany();

  console.log('✅ Cleaned existing data');

  // Create Admin user
  const admin = await prisma.user.create({
    data: {
      email: 'admin@talenthub.com',
      password: await bcrypt.hash('admin123', 10),
      firstName: 'Admin',
      lastName: 'User',
      role: Role.ADMIN,
    },
  });
  console.log(`✅ Created admin: ${admin.email}`);

  // Create Recruiter users
  const recruiter1 = await prisma.user.create({
    data: {
      email: 'recruiter@talenthub.com',
      password: await bcrypt.hash('recruiter123', 10),
      firstName: 'Sarah',
      lastName: 'Johnson',
      role: Role.RECRUITER,
    },
  });
  console.log(`✅ Created recruiter: ${recruiter1.email}`);

  const recruiter2 = await prisma.user.create({
    data: {
      email: 'recruiter2@talenthub.com',
      password: await bcrypt.hash('recruiter123', 10),
      firstName: 'Mike',
      lastName: 'Williams',
      role: Role.RECRUITER,
    },
  });
  console.log(`✅ Created recruiter: ${recruiter2.email}`);

  // Create Job 1: Software Engineer
  const job1 = await prisma.job.create({
    data: {
      title: 'Senior Software Engineer',
      description: `We are looking for an experienced Senior Software Engineer to join our growing team.

**Responsibilities:**
- Design and implement scalable backend services
- Collaborate with cross-functional teams
- Mentor junior developers
- Participate in code reviews

**Requirements:**
- 5+ years of experience in software development
- Proficiency in TypeScript, Node.js, and PostgreSQL
- Experience with cloud services (AWS/GCP)
- Strong problem-solving skills`,
      internalNotes: 'Priority hire for Q1. Budget: $150k-$180k. Remote OK.',
      welcomeMessage: `Welcome to TechCorp's video interview!

We're excited to learn more about you. This interview consists of a few short questions that will help us understand your experience and skills.

Take your time to think through each question. There's no right or wrong answer—we want to hear your authentic thoughts.

Good luck! 🚀`,
      invitationEmailContent: `Hi {{firstName}},

Thank you for applying to the Senior Software Engineer position at TechCorp!

We'd love to learn more about you through a short video interview. Click the link below to get started:

{{interviewLink}}

The interview should take about 15-20 minutes. You can complete it at any time that works for you.

Best regards,
The TechCorp Hiring Team`,
      recruiterId: recruiter1.id,
    },
  });
  console.log(`✅ Created job: ${job1.title}`);

  // Create questions for Job 1
  const questions1 = await prisma.question.createMany({
    data: [
      {
        jobId: job1.id,
        questionText: 'Tell us about yourself and your background in software engineering.',
        extraDetails: 'Feel free to mention your education, key experiences, and what drives your passion for technology.',
        maxRecordingTime: 120,
        thinkingTime: 30,
        maxRetakes: 2,
        orderIndex: 0,
      },
      {
        jobId: job1.id,
        questionText: 'Describe a challenging technical problem you solved recently.',
        extraDetails: 'Walk us through your approach, the technologies used, and the outcome.',
        maxRecordingTime: 180,
        thinkingTime: 45,
        maxRetakes: 2,
        orderIndex: 1,
      },
      {
        jobId: job1.id,
        questionText: 'How do you approach code reviews and mentoring junior developers?',
        extraDetails: 'Share your philosophy on knowledge sharing and team growth.',
        maxRecordingTime: 120,
        thinkingTime: 30,
        maxRetakes: 2,
        orderIndex: 2,
      },
      {
        jobId: job1.id,
        questionText: 'Where do you see yourself in 3-5 years?',
        extraDetails: 'Share your career aspirations and how this role fits into your journey.',
        maxRecordingTime: 90,
        thinkingTime: 20,
        maxRetakes: 1,
        orderIndex: 3,
      },
    ],
  });
  console.log(`✅ Created ${questions1.count} questions for ${job1.title}`);

  // Create Job 2: Product Designer
  const job2 = await prisma.job.create({
    data: {
      title: 'Product Designer',
      description: `Join our design team to create beautiful and intuitive user experiences.

**What you'll do:**
- Lead the design process from research to delivery
- Create wireframes, prototypes, and high-fidelity designs
- Conduct user research and usability testing
- Work closely with product and engineering teams`,
      internalNotes: 'Need someone with SaaS experience. Figma proficiency required.',
      welcomeMessage: `Hi there! 👋

Thanks for your interest in joining our design team. We can't wait to see your creativity!

This video interview will help us understand your design thinking and approach. Feel free to share examples from your portfolio as you answer.`,
      invitationEmailContent: `Hello {{firstName}},

We loved reviewing your portfolio! Let's take the next step.

Complete your video interview here: {{interviewLink}}

Looking forward to meeting you virtually!

The Design Team`,
      recruiterId: recruiter1.id,
    },
  });
  console.log(`✅ Created job: ${job2.title}`);

  // Create questions for Job 2
  const questions2 = await prisma.question.createMany({
    data: [
      {
        jobId: job2.id,
        questionText: "Walk us through a recent design project you're proud of.",
        extraDetails: 'Explain the problem, your process, and the impact of your design.',
        maxRecordingTime: 180,
        thinkingTime: 30,
        maxRetakes: 2,
        orderIndex: 0,
      },
      {
        jobId: job2.id,
        questionText: 'How do you handle feedback and critique on your designs?',
        maxRecordingTime: 120,
        thinkingTime: 20,
        maxRetakes: 2,
        orderIndex: 1,
      },
      {
        jobId: job2.id,
        questionText: 'Describe your ideal design process from start to finish.',
        extraDetails: 'Include how you collaborate with stakeholders and developers.',
        maxRecordingTime: 150,
        thinkingTime: 30,
        maxRetakes: 1,
        orderIndex: 2,
      },
    ],
  });
  console.log(`✅ Created ${questions2.count} questions for ${job2.title}`);

  // Create candidates for Job 1
  const candidatesData = [
    { firstName: 'John', lastName: 'Doe', email: 'john.doe@email.com', phone: '+1-555-0101' },
    { firstName: 'Jane', lastName: 'Smith', email: 'jane.smith@email.com', phone: '+1-555-0102' },
    { firstName: 'Alex', lastName: 'Chen', email: 'alex.chen@email.com' },
    { firstName: 'Maria', lastName: 'Garcia', email: 'maria.garcia@email.com', phone: '+1-555-0104' },
    { firstName: 'James', lastName: 'Wilson', email: 'james.wilson@email.com' },
    { firstName: 'Emma', lastName: 'Brown', email: 'emma.brown@email.com', phone: '+1-555-0106' },
    { firstName: 'David', lastName: 'Lee', email: 'david.lee@email.com' },
    { firstName: 'Sophie', lastName: 'Taylor', email: 'sophie.taylor@email.com' },
  ];

  const statuses = [
    CandidateStatus.PENDING,
    CandidateStatus.PENDING,
    CandidateStatus.SHORTLISTED,
    CandidateStatus.SHORTLISTED,
    CandidateStatus.REJECTED,
    CandidateStatus.PENDING,
    CandidateStatus.ON_HOLD,
    CandidateStatus.TALENT_POOL,
  ];

  const invitationStatuses = [
    InvitationStatus.SENT,
    InvitationStatus.OPENED,
    InvitationStatus.COMPLETED,
    InvitationStatus.COMPLETED,
    InvitationStatus.COMPLETED,
    InvitationStatus.PENDING,
    InvitationStatus.SENT,
    InvitationStatus.COMPLETED,
  ];

  for (let i = 0; i < candidatesData.length; i++) {
    const token = uuidv4();
    const candidate = await prisma.candidate.create({
      data: {
        ...candidatesData[i],
        jobId: job1.id,
        status: statuses[i],
        invitation: {
          create: {
            token,
            status: invitationStatuses[i],
            sentAt: invitationStatuses[i] !== InvitationStatus.PENDING ? new Date() : null,
            openedAt: (invitationStatuses[i] === InvitationStatus.OPENED || invitationStatuses[i] === InvitationStatus.COMPLETED) ? new Date() : null,
            completedAt: invitationStatuses[i] === InvitationStatus.COMPLETED ? new Date() : null,
          },
        },
        statusHistory: {
          create: {
            toStatus: statuses[i],
          },
        },
      },
    });
    console.log(`✅ Created candidate: ${candidate.firstName} ${candidate.lastName} (Token: ${token})`);
  }

  // Create some candidates for Job 2
  const designCandidates = [
    { firstName: 'Lisa', lastName: 'Park', email: 'lisa.park@email.com' },
    { firstName: 'Tom', lastName: 'Anderson', email: 'tom.anderson@email.com' },
    { firstName: 'Nina', lastName: 'Patel', email: 'nina.patel@email.com' },
  ];

  for (const candidateData of designCandidates) {
    const token = uuidv4();
    const candidate = await prisma.candidate.create({
      data: {
        ...candidateData,
        jobId: job2.id,
        status: CandidateStatus.PENDING,
        invitation: {
          create: {
            token,
            status: InvitationStatus.SENT,
            sentAt: new Date(),
          },
        },
        statusHistory: {
          create: {
            toStatus: CandidateStatus.PENDING,
          },
        },
      },
    });
    console.log(`✅ Created candidate: ${candidate.firstName} ${candidate.lastName} (Token: ${token})`);
  }

  console.log('\n🎉 Seed completed successfully!\n');
  console.log('='.repeat(50));
  console.log('TEST CREDENTIALS:');
  console.log('='.repeat(50));
  console.log('Admin:     admin@talenthub.com / admin123');
  console.log('Recruiter: recruiter@talenthub.com / recruiter123');
  console.log('='.repeat(50));
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
