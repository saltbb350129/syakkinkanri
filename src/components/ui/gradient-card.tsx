import * as React from 'react';
import { cn } from '@/lib/utils';
import { Card } from './card';

const GradientCard = ({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
  return (
    <Card 
      className={cn(
        "relative overflow-hidden bg-card shadow-lg",
        className
      )}
      {...props}
    >
      <div className="absolute inset-0 p-[1.5px] pointer-events-none">
        <div className="w-full h-full rounded-lg bg-gradient-to-br from-[#E6E0FF]/50 via-[#673AB7] to-[#E6E0FF]/50" />
      </div>
      <div className="relative z-10">
        {children}
      </div>
    </Card>
  );
};

export { GradientCard };
