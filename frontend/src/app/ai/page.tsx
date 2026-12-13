import { redirect } from 'next/navigation';

// The AI Pet Care Hub feature has been retired.
export default function AiPage() {
  redirect('/dashboard');
}
