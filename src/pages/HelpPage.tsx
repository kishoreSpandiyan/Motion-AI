import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  FileVideo,
  HardDrive,
  Lock,
  ScanLine,
  Settings,
} from 'lucide-react';
import { ROUTES, VIDEO_CONSTRAINTS } from '@/lib/constants';
import { formatBytes } from '@/lib/utils';
import { PageHeader } from '@/components/layout';
import { PageTransition } from '@/components/common';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';

const HELP_SECTIONS = [
  {
    icon: FileVideo,
    title: 'Supported Video Formats',
    description: `Upload browser-decodable MP4 (H.264) or WebM (VP8/VP9) videos up to ${formatBytes(
      VIDEO_CONSTRAINTS.maxFileSizeBytes,
    )} and ${VIDEO_CONSTRAINTS.maxDurationSeconds} seconds. Non-H.264 MP4 files (such as mp4v or HEVC) may be rejected by your browser.`,
  },
  {
    icon: ScanLine,
    title: 'Capturing Accurate Pose Landmarks',
    description:
      'Keep one human subject clearly framed from head to toe with steady lighting and minimal camera shake. Use the landmark overlay and confidence table in Motion Studio to verify detections frame by frame.',
  },
  {
    icon: Cpu,
    title: 'Performance on Intel i5 Laptops',
    description:
      'Keep the default Lite pose model, 480 px processing width, and 15 FPS extraction rate for smooth execution. You can adjust these or enable CPU fallback anytime in Settings.',
  },
  {
    icon: HardDrive,
    title: 'Local Storage & Privacy',
    description:
      'All video decoding, frame extraction, and pose estimation happen locally inside your browser. Projects, export records, and settings are stored strictly in IndexedDB on this device.',
  },
  {
    icon: Lock,
    title: 'Motion Assistant & Optional Groq AI',
    description:
      'Motion Assistant works right away in Local FAQ fallback mode and never receives your video files. To enable AI-powered answers locally, configure GROQ_API_KEY in a server-side .env and run npm run assistant-server.',
  },
];

export function HelpPage() {
  return (
    <PageTransition className="space-y-8">
      <PageHeader
        title="Help & Documentation"
        description="Practical guidance for uploading videos, running local pose tracking, and tuning performance."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={ROUTES.settings}>
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Open Settings
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {HELP_SECTIONS.map(({ icon: Icon, title, description }) => (
          <Card key={title} className="bg-white">
            <CardHeader>
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="border-border-accent bg-surface">
        <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-foreground">Quick Start</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Open Motion Studio, drop in an MP4 or WebM clip, and run MediaPipe Pose Landmarker.
            </p>
          </div>
          <Button asChild>
            <Link to={ROUTES.studio}>
              Open Motion Studio
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </PageTransition>
  );
}
