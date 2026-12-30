import React from 'react';

const Logo = ({ onClick, className = '' }) => {
  const content = (
    <>
      <span className="app-brand__mark">
        <img src="/logo.png" alt="" />
      </span>
      <span className="app-brand__name">
        Lab<span>Connect</span>
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={['app-brand', className].filter(Boolean).join(' ')} onClick={onClick}>
        {content}
      </button>
    );
  }

  return <div className={['app-brand', className].filter(Boolean).join(' ')}>{content}</div>;
};

export default Logo;
