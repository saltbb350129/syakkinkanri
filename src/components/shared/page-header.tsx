import type { FC, ReactNode } from 'react';

type PageHeaderProps = {
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
};

export const PageHeader: FC<PageHeaderProps> = ({ title, description, children }) => {
  const isStringDescription = typeof description === 'string';

  return (
    <div className="mb-8">
      <div className="flex justify-between items-start mb-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent">{title}</h1>
          {isStringDescription ? (
            <p className="text-muted-foreground mt-1">{description}</p>
          ) : (
            <div className="text-muted-foreground mt-1">{description}</div>
          )}
        </div>
        {children && <div>{children}</div>}
      </div>
    </div>
  );
};
