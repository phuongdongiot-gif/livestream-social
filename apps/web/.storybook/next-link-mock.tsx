import React from 'react';

interface MockLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

export default function NextLinkMock({
  href,
  children,
  ...props
}: MockLinkProps) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
