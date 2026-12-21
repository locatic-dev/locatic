import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'

export function TagLink({
  tag,
  className,
}: {
  tag: string
  className?: string
}) {
  return (
    <Link
      to="/t/$tag"
      params={{ tag }}
      preload="intent"
      className={cn(
        'rounded-control text-meta text-text-muted underline-offset-2 hover:text-text hover:underline',
        className,
      )}
    >
      #{tag}
    </Link>
  )
}
