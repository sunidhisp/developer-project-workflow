import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/Feedback';

export default function NotFoundPage() {
  return (
    <EmptyState title="Page not found" action={<Link to="/" className="btn-primary">Go to dashboard</Link>}>
      The page doesn’t exist, or you don’t have access to it.
    </EmptyState>
  );
}
