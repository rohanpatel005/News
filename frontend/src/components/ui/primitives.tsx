import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4EFE6] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-[#C84B24] text-[#FBF8F1] border border-[#963416] hover:bg-[#AD3D1B] shadow-[0_2px_0_#7F2B11]',
        secondary:
          'bg-[#EAE2D3] text-[#1C1917] border border-[#BEB099] hover:bg-[#DFD4C0] shadow-[0_1px_0_#C8BDA8]',
        violet:
          'bg-[#2B5B84] text-[#FBF8F1] border border-[#1E4260] hover:bg-[#234B6D] shadow-[0_2px_0_#19354E]',
        ghost:
          'text-[#4A433C] border border-transparent hover:bg-[#EAE2D3] hover:text-[#1C1917]',
        danger:
          'bg-[#F9E7E7] text-[#8F1F20] border border-[#D8A3A3] hover:bg-[#F3D5D5]',
        success:
          'bg-[#E4EFE8] text-[#1F513B] border border-[#9EC3AE] hover:bg-[#D5E7DC]',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4',
        lg: 'h-10 px-5',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#CEC2AD] bg-[#FBF8F1] shadow-[0_2px_0_#DED4C3]',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 py-4 border-b border-[#DED4C3]', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border font-mono',
  {
    variants: {
      variant: {
        default: 'bg-[#EAE2D3] text-[#433C36] border-[#C9BCAA]',
        blue: 'bg-[#E5EEF5] text-[#1F496B] border-[#ABC2D6]',
        violet: 'bg-[#F8EAE3] text-[#9E3516] border-[#E0B09F]',
        emerald: 'bg-[#E4EFE8] text-[#1F513B] border-[#9EC3AE]',
        amber: 'bg-[#F7EEDB] text-[#7D4E0D] border-[#DFC48D]',
        rose: 'bg-[#F9E7E7] text-[#8F1F20] border-[#D8A3A3]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-9 w-full rounded-lg border border-[#C6B9A3] bg-[#FBF8F1] px-3 text-sm text-[#1C1917] placeholder:text-[#756C63] focus:border-[#C84B24] focus:outline-none focus:ring-2 focus:ring-[#C84B24]/25',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-9 rounded-lg border border-[#C6B9A3] bg-[#FBF8F1] px-3 text-sm text-[#1C1917] focus:border-[#C84B24] focus:outline-none focus:ring-2 focus:ring-[#C84B24]/25',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-[#C6B9A3] bg-[#FBF8F1] p-3 text-sm text-[#1C1917] placeholder:text-[#756C63] focus:border-[#C84B24] focus:outline-none focus:ring-2 focus:ring-[#C84B24]/25',
        className
      )}
      {...props}
    />
  );
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B24] disabled:opacity-50',
        checked
          ? 'bg-[#C84B24] border-[#963416]'
          : 'bg-[#D6CCB9] border-[#B5A892]'
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-[#FBF8F1] shadow transition-transform',
          checked ? 'translate-x-4.5' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#BFB29C] bg-[#FBF8F1] px-6 py-12 text-center">
      <div className="mb-3 rounded-full border border-[#CEC2AD] bg-[#EAE2D3] p-3 text-[#575049]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#1C1917]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#575049]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-xl border border-[#CEC2AD] bg-[#EAE2D3]/70"
          />
        ))}
      </div>
      <div className="flex items-center justify-center rounded-xl border border-[#CEC2AD] bg-[#FBF8F1] py-16 text-sm font-medium text-[#575049]">
        {label}
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#D8A3A3] bg-[#F9E7E7] p-6 text-center">
      <p className="text-sm font-semibold text-[#8F1F20]">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
