
import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  fullWidth?: boolean;
  variant?: 'primary' | 'secondary';
}

const Button: React.FC<ButtonProps> = ({ children, fullWidth = false, variant = 'primary', ...props }) => {
  const baseClasses = `
    ${fullWidth ? 'w-full' : ''}
    px-4 py-2.5 text-white font-semibold rounded-lg shadow-md
    focus:outline-none focus:ring-2 focus:ring-primary-light focus:ring-opacity-75
    disabled:bg-gray-600 disabled:cursor-not-allowed disabled:opacity-50
    transition-all duration-200 text-sm
  `;

  const variantClasses = {
    primary: 'bg-gradient-to-r from-secondary to-primary hover:from-secondary-light hover:to-primary-light',
    secondary: 'bg-background-light border border-border hover:bg-border',
  }

  return (
    <button
      className={`${baseClasses} ${variantClasses[variant]}`}
      {...props}
    >
      {children}
    </button>
  );
};

export default React.memo(Button);
