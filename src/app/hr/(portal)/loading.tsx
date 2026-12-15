import { CardSkeleton } from '../../../components/ui/States';

export default function HrLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-56 rounded bg-[#EFF8FF] animate-pulse" />
      <CardSkeleton count={4} />
    </div>
  );
}
