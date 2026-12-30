import React, { forwardRef, useId } from 'react';

export const Field = ({ label, htmlFor, hint, error, optional = false, children, className = '' }) => (
  <div className={['ui-field', className].filter(Boolean).join(' ')}>
    {label && (
      <label className="ui-label" htmlFor={htmlFor}>
        <span>{label}</span>
        {optional && <span className="ui-label__optional">Optional</span>}
      </label>
    )}
    {children}
    {error ? (
      <span className="ui-field__error" role="alert">
        {error}
      </span>
    ) : (
      hint && <span className="ui-field__hint">{hint}</span>
    )}
  </div>
);

export const Input = forwardRef(({ icon, invalid = false, className = '', id, ...props }, ref) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const inputClasses = ['ui-input', invalid ? 'ui-input--error' : '', className].filter(Boolean).join(' ');

  if (!icon) {
    return <input ref={ref} id={inputId} className={inputClasses} aria-invalid={invalid || undefined} {...props} />;
  }

  return (
    <div className="ui-input-wrap">
      <span className="ui-input-icon">{icon}</span>
      <input ref={ref} id={inputId} className={inputClasses} aria-invalid={invalid || undefined} {...props} />
    </div>
  );
});

Input.displayName = 'Input';

export const Textarea = forwardRef(({ invalid = false, className = '', ...props }, ref) => (
  <textarea
    ref={ref}
    className={['ui-input', invalid ? 'ui-input--error' : '', className].filter(Boolean).join(' ')}
    aria-invalid={invalid || undefined}
    {...props}
  />
));

Textarea.displayName = 'Textarea';

export const Select = forwardRef(({ invalid = false, className = '', children, ...props }, ref) => (
  <select
    ref={ref}
    className={['ui-input', invalid ? 'ui-input--error' : '', className].filter(Boolean).join(' ')}
    aria-invalid={invalid || undefined}
    {...props}
  >
    {children}
  </select>
));

Select.displayName = 'Select';
