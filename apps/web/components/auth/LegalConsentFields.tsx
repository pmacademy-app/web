import type React from 'react'
import Link from 'next/link'
import { MINIMUM_SIGNUP_AGE } from '@/lib/legal/consent'

export interface LegalConsentFieldsProps {
  /** Spread onto the Terms/Privacy checkbox. Works with react-hook-form `register()` or controlled props. */
  termsInputProps: React.ComponentPropsWithRef<'input'>
  /** Spread onto the minimum-age checkbox. */
  ageInputProps: React.ComponentPropsWithRef<'input'>
  termsError?: string
  ageError?: string
  disabled?: boolean
}

const CHECKBOX_CLASS =
  'mt-0.5 size-5 shrink-0 rounded-md border-border-strong text-primary accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1'

/**
 * The two legal acknowledgements required before an account can be created.
 *
 * Shared by the signup form and the Google consent gate so the copy, ids and links
 * cannot drift apart. Presentational only: the caller owns the state, and the server
 * owns the recorded timestamp and document versions. The boxes are never pre-ticked;
 * callers must start them unchecked.
 */
export function LegalConsentFields({
  termsInputProps,
  ageInputProps,
  termsError,
  ageError,
  disabled,
}: LegalConsentFieldsProps) {
  return (
    <div className="space-y-1 pt-1">
      <div>
        <label htmlFor="signup-accept-terms" className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
          <input
            id="signup-accept-terms"
            type="checkbox"
            disabled={disabled}
            aria-invalid={termsError ? true : undefined}
            aria-describedby={termsError ? 'accept-terms-error' : undefined}
            className={CHECKBOX_CLASS}
            {...termsInputProps}
          />
          <span className="text-[0.9375rem] leading-snug text-foreground">
            I have read and agree to the{' '}
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
            >
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {termsError && (
          <p id="accept-terms-error" className="mt-1 text-[0.8125rem] font-medium text-destructive" role="alert">
            {termsError}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="signup-confirm-age" className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
          <input
            id="signup-confirm-age"
            type="checkbox"
            disabled={disabled}
            aria-invalid={ageError ? true : undefined}
            aria-describedby={ageError ? 'confirm-age-error' : undefined}
            className={CHECKBOX_CLASS}
            {...ageInputProps}
          />
          <span className="text-[0.9375rem] leading-snug text-foreground">
            I confirm I am at least {MINIMUM_SIGNUP_AGE} years old.
          </span>
        </label>
        {ageError && (
          <p id="confirm-age-error" className="mt-1 text-[0.8125rem] font-medium text-destructive" role="alert">
            {ageError}
          </p>
        )}
      </div>
    </div>
  )
}
