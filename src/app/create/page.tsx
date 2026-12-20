'use client';

/**
 * NON-TECHNICAL WIZARD ONBOARDING
 *
 * File: src/app/create/page.tsx
 *
 * The Shopify-level simple wizard for non-technical users.
 * NO CODE. NO FILES. NO JARGON.
 *
 * Flow:
 * 1. "What do you want to build?" - AI-suggested templates
 * 2. "Who will use this?" - Auto-selects tier (Personal/Team/Sell)
 * 3. "Generating..." - Plain English progress
 * 4. "Your app is ready!" - Interactive preview
 */

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Sparkles, Loader2, Check, User, Users, DollarSign, ShoppingBag, TrendingUp, Calendar, FileText, BarChart, Mail } from 'lucide-react';

// ============================================================================
// TYPES
// ============================================================================

type WizardStep = 'idea' | 'purpose' | 'generating' | 'ready';

interface AppTemplate {
  id: string;
  icon: any;
  title: string;
  description: string;
  prompt: string;
  color: string;
}

interface AppPurpose {
  id: 'personal' | 'team' | 'sell';
  icon: any;
  title: string;
  description: string;
  badge?: string;
}

// ============================================================================
// DATA
// ============================================================================

const APP_TEMPLATES: AppTemplate[] = [
  {
    id: 'crm',
    icon: Users,
    title: 'Customer Manager',
    description: 'Track your customers, leads, and sales',
    prompt: 'Build a CRM to track customers, leads, and sales pipeline with contact management',
    color: 'from-sky',
  },
  {
    id: 'inventory',
    icon: ShoppingBag,
    title: 'Inventory Tracker',
    description: 'Manage your products and stock levels',
    prompt: 'Build an inventory management system to track products, stock levels, and orders',
    color: 'from-mint',
  },
  {
    id: 'booking',
    icon: Calendar,
    title: 'Booking System',
    description: 'Let customers book appointments with you',
    prompt: 'Build a booking and appointment scheduling system with calendar and notifications',
    color: 'from-ember',
  },
  {
    id: 'analytics',
    icon: BarChart,
    title: 'Analytics Dashboard',
    description: 'Visualize your business data',
    prompt: 'Build an analytics dashboard to visualize business metrics, charts, and reports',
    color: 'from-sky',
  },
  {
    id: 'email',
    icon: Mail,
    title: 'Email Campaign Tool',
    description: 'Send newsletters to your audience',
    prompt: 'Build an email campaign and newsletter tool with templates and subscriber management',
    color: 'from-ember',
  },
  {
    id: 'invoice',
    icon: FileText,
    title: 'Invoice Generator',
    description: 'Create and send professional invoices',
    prompt: 'Build an invoicing system to create, send, and track invoices with payment tracking',
    color: 'from-sun',
  },
  {
    id: 'ecommerce',
    icon: TrendingUp,
    title: 'Online Store',
    description: 'Sell products online with payments',
    prompt: 'Build an e-commerce store with product listings, shopping cart, and Stripe payments',
    color: 'from-ember',
  },
  {
    id: 'custom',
    icon: Sparkles,
    title: 'Something Else',
    description: 'Describe your own idea',
    prompt: '',
    color: 'from-mint',
  },
];

const APP_PURPOSES: AppPurpose[] = [
  {
    id: 'personal',
    icon: User,
    title: 'Just for me',
    description: 'Personal tool to help me work faster',
  },
  {
    id: 'team',
    icon: Users,
    title: 'For my team',
    description: 'Share with colleagues and team members',
    badge: 'Popular',
  },
  {
    id: 'sell',
    icon: DollarSign,
    title: 'To sell',
    description: 'Monetize and sell to customers',
    badge: 'Most Revenue',
  },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function CreateWizard() {
  const router = useRouter();
  const { data: session, status } = useSession();

  // Wizard state
  const [step, setStep] = useState<WizardStep>('idea');
  const [selectedTemplate, setSelectedTemplate] = useState<AppTemplate | null>(null);
  const [customIdea, setCustomIdea] = useState('');
  const [selectedPurpose, setSelectedPurpose] = useState<AppPurpose | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login?from=/create');
    }
  }, [status, router]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen text-ink flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ember" />
      </div>
    );
  }

  if (!session) {
    return null;
  }

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleTemplateSelect = (template: AppTemplate) => {
    setSelectedTemplate(template);
    setError(null);

    // If custom, don't auto-advance
    if (template.id !== 'custom') {
      setTimeout(() => setStep('purpose'), 300);
    }
  };

  const handleCustomSubmit = () => {
    if (!customIdea.trim()) {
      setError('Please describe what you want to build');
      return;
    }

    setSelectedTemplate({
      id: 'custom',
      icon: Sparkles,
      title: customIdea.slice(0, 50),
      description: customIdea,
      prompt: customIdea,
      color: 'from-sky',
    });

    setStep('purpose');
  };

  const handlePurposeSelect = (purpose: AppPurpose) => {
    setSelectedPurpose(purpose);
    setError(null);
    setTimeout(() => startGeneration(purpose), 500);
  };

  const startGeneration = async (purpose: AppPurpose) => {
    if (!selectedTemplate) return;

    setStep('generating');
    setIsGenerating(true);
    setGenerationProgress(0);
    setCurrentStep('Starting your project...');

    try {
      // Simulate progress updates
      const progressSteps = [
        { progress: 10, message: 'Understanding your idea...' },
        { progress: 25, message: 'Designing your app...' },
        { progress: 40, message: 'Building features...' },
        { progress: 60, message: 'Adding finishing touches...' },
        { progress: 80, message: 'Testing everything...' },
        { progress: 95, message: 'Almost ready...' },
      ];

      let stepIndex = 0;
      const progressInterval = setInterval(() => {
        if (stepIndex < progressSteps.length) {
          const { progress, message } = progressSteps[stepIndex];
          setGenerationProgress(progress);
          setCurrentStep(message);
          stepIndex++;
        }
      }, 3000);

      // Determine generation mode based on purpose
      const mode = purpose.id === 'personal'
        ? 'PERSONAL'
        : purpose.id === 'team'
        ? 'SAAS'
        : 'PREVIEW'; // For sell, start with preview

      // Call generation API
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: selectedTemplate.prompt,
          mode,
        }),
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create your app');
      }

      const data = await response.json();
      setJobId(data.jobId);

      // Generation runs in the background; follow it on the progress page.
      router.push(`/generate/progress/${data.jobId}`);

    } catch (err) {
      console.error('Generation error:', err);
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setIsGenerating(false);

      // Go back to purpose selection
      setTimeout(() => setStep('purpose'), 2000);
    }
  };

  const goBack = () => {
    if (step === 'purpose') {
      setStep('idea');
      setSelectedTemplate(null);
      setCustomIdea('');
    } else if (step === 'generating' || step === 'ready') {
      // Can't go back during/after generation
      return;
    }
  };

  const viewApp = () => {
    if (jobId) {
      router.push(`/generate/progress/${jobId}`);
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="min-h-screen text-ink">
      {/* Header */}
      <div className="border-b border-line">
        <div className="container mx-auto px-6 py-4 max-w-6xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-lg font-semibold">Create Your App</h1>
                <p className="text-xs text-ink-4">No code required</p>
              </div>
            </div>

            {/* Progress dots */}
            {step !== 'ready' && (
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full transition-all ${step === 'idea' ? 'bg-ember w-6' : 'bg-ink/10'}`} />
                <div className={`w-2 h-2 rounded-full transition-all ${step === 'purpose' ? 'bg-ember w-6' : 'bg-ink/10'}`} />
                <div className={`w-2 h-2 rounded-full transition-all ${step === 'generating' ? 'bg-ember w-6' : 'bg-ink/10'}`} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-6 py-16 max-w-6xl">

        {/* STEP 1: IDEA */}
        {step === 'idea' && (
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-semibold tracking-[-0.035em] mb-4">
                What do you want to build?
              </h2>
              <p className="text-xl text-ink-3">
                Choose a template or describe your own idea
              </p>
            </div>

            {/* Templates Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {APP_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  onClick={() => handleTemplateSelect(template)}
                  className={`group relative text-left p-6 rounded-2xl border-2 transition-all ${
                    selectedTemplate?.id === template.id
                      ? 'border-ember bg-ember/10'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
                  }`}
                >
                  {/* Icon */}

                  {/* Text */}
                  <h3 className="text-lg font-semibold mb-2">{template.title}</h3>
                  <p className="text-sm text-ink-3 leading-relaxed">
                    {template.description}
                  </p>

                  {/* Check mark */}
                  {selectedTemplate?.id === template.id && (
                    <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-ember flex items-center justify-center">
                    </div>
                  )}
                </button>
              ))}
            </div>

            {/* Custom idea input */}
            {selectedTemplate?.id === 'custom' && (
              <div className="max-w-2xl mx-auto mt-8">
                <div className="bg-surface border border-line rounded-2xl p-6">
                  <label className="block text-sm font-medium text-ink-3 mb-3">
                    Describe what you want to build
                  </label>
                  <textarea
                    value={customIdea}
                    onChange={(e) => setCustomIdea(e.target.value)}
                    placeholder="e.g., A tool to manage my rental properties with tenant info, payment tracking, and maintenance requests..."
                    className="w-full h-32 bg-surface border border-line rounded-xl px-4 py-3 text-ink placeholder:text-ink-4 resize-none focus:outline-none focus:ring-2 focus:ring-ember focus:border-transparent"
                    autoFocus
                  />

                  <button
                    onClick={handleCustomSubmit}
                    disabled={!customIdea.trim()}
                    className="mt-4 w-full px-6 py-4 bg-ember text-white rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="max-w-2xl mx-auto mt-6 p-4 bg-danger/10 border border-danger/20 rounded-xl">
                <p className="text-danger text-sm text-center">{error}</p>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: PURPOSE */}
        {step === 'purpose' && (
          <div className="max-w-4xl mx-auto">
            <button
              onClick={goBack}
              className="mb-8 flex items-center gap-2 text-ink-3 hover:text-ink transition-colors"
            >
              Back
            </button>

            <div className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-semibold tracking-[-0.035em] mb-4">
                Who will use this?
              </h2>
              <p className="text-xl text-ink-3">
                This helps us set up the right features for you
              </p>
            </div>

            {/* Purpose options */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {APP_PURPOSES.map((purpose) => (
                <button
                  key={purpose.id}
                  onClick={() => handlePurposeSelect(purpose)}
                  className={`group relative text-center p-8 rounded-2xl border-2 transition-all ${
                    selectedPurpose?.id === purpose.id
                      ? 'border-ember bg-ember/10'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
                  }`}
                >
                  {/* Badge */}
                  {purpose.badge && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-ember text-white text-xs font-semibold rounded-full">
                      {purpose.badge}
                    </div>
                  )}

                  {/* Icon */}

                  {/* Text */}
                  <h3 className="text-xl font-semibold mb-3">{purpose.title}</h3>
                  <p className="text-sm text-ink-3 leading-relaxed">
                    {purpose.description}
                  </p>

                  {/* Check mark */}
                  {selectedPurpose?.id === purpose.id && (
                    <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-ember flex items-center justify-center">
                    </div>
                  )}
                </button>
              ))}
            </div>

            {/* Preview of selected */}
            {selectedTemplate && (
              <div className="mt-12 p-6 bg-surface border border-line rounded-2xl">
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-sm text-ink-4 mb-1">You're building:</p>
                    <p className="text-lg font-semibold">{selectedTemplate.title}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: GENERATING */}
        {step === 'generating' && (
          <div className="max-w-2xl mx-auto text-center">
            <div className="mb-12">
              {/* Animated icon */}

              <h2 className="text-4xl md:text-5xl font-semibold tracking-[-0.035em] mb-4">
                Building your app
              </h2>
              <p className="text-xl text-ink-3 mb-8">
                {currentStep}
              </p>

              {/* Progress bar */}
              <div className="w-full h-3 bg-surface-2 rounded-full overflow-hidden mb-4">
                <div
                  className="h-full bg-ember transition-all duration-1000 ease-out"
                  style={{ width: `${generationProgress}%` }}
                />
              </div>
              <p className="text-sm text-ink-4">{generationProgress}% complete</p>
            </div>

            {/* What's happening */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
              <div className="p-6 bg-surface border border-line rounded-xl">
                <h3 className="font-semibold mb-2">Smart Features</h3>
                <p className="text-sm text-ink-3">
                  Adding exactly what you need
                </p>
              </div>

              <div className="p-6 bg-surface border border-line rounded-xl">
                <h3 className="font-semibold mb-2">Clean Design</h3>
                <p className="text-sm text-ink-3">
                  Professional look and feel
                </p>
              </div>

              <div className="p-6 bg-surface border border-line rounded-xl">
                <h3 className="font-semibold mb-2">Ready to Use</h3>
                <p className="text-sm text-ink-3">
                  Works immediately after
                </p>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="mt-8 p-4 bg-danger/10 border border-danger/20 rounded-xl">
                <p className="text-danger text-sm">{error}</p>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: READY */}
        {step === 'ready' && (
          <div className="max-w-3xl mx-auto text-center">
            {/* Success animation */}
            <div className="relative inline-flex items-center justify-center w-32 h-32 mb-8">
              <div className="relative w-24 h-24 rounded-full bg-mint flex items-center justify-center">
              </div>
            </div>

            <h2 className="text-5xl md:text-6xl font-semibold tracking-[-0.035em] mb-4">
              Your app is ready!
            </h2>
            <p className="text-xl text-ink-3 mb-12">
              {selectedTemplate?.title} has been created and is ready to use
            </p>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
              <button
                onClick={viewApp}
                className="px-8 py-4 bg-ember text-white rounded-xl font-semibold transition-all flex items-center justify-center gap-2"
              >
                Open My App
              </button>

              <button
                onClick={() => router.push('/dashboard')}
                className="px-8 py-4 bg-surface border border-line text-ink rounded-xl font-semibold hover:bg-surface-2 hover:border-line-strong transition-all"
              >
                Go to Dashboard
              </button>
            </div>

            {/* What's next */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
              <div className="p-6 bg-surface border border-line rounded-xl">
                <h3 className="font-semibold mb-2">Customize It</h3>
                <p className="text-sm text-ink-3">
                  Chat with AI to add features and make changes
                </p>
              </div>

              <div className="p-6 bg-surface border border-line rounded-xl">
                <h3 className="font-semibold mb-2">Go Live</h3>
                <p className="text-sm text-ink-3">
                  Deploy to the web with one click
                </p>
              </div>

              <div className="p-6 bg-surface border border-line rounded-xl">
                <h3 className="font-semibold mb-2">Earn Money</h3>
                <p className="text-sm text-ink-3">
                  {selectedPurpose?.id === 'sell'
                    ? 'List in marketplace and start earning'
                    : 'Upgrade to sell in marketplace later'}
                </p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
