import React from 'react';
import { Clock3, ShieldAlert } from 'lucide-react';
import { getLocalizedText } from '../i18n/translations';
import type { RegistrationApprovalStatus } from '../types/marketplace';

interface RegistrationReviewNoticeProps {
  status: RegistrationApprovalStatus;
  reason?: string;
  language: 'ar' | 'fr' | 'en';
}

export const RegistrationReviewNotice: React.FC<RegistrationReviewNoticeProps> = ({
  status,
  reason,
  language,
}) => {
  const isPending = status === 'pending';
  const Icon = isPending ? Clock3 : ShieldAlert;
  const title =
    status === 'suspended'
      ? getLocalizedText(language, 'تم تعليق التسجيل', 'Registration suspended', 'Inscription suspendue')
      : isPending
        ? getLocalizedText(language, 'طلبك قيد المراجعة', 'Your application is under review', 'Votre demande est en cours de vérification')
        : getLocalizedText(language, 'لم تتم الموافقة على طلبك', 'Your application was not approved', 'Votre demande n’a pas été approuvée');
  const message = isPending
    ? getLocalizedText(
        language,
        'سنفعّل بوابتك بعد مراجعة معلوماتك والموافقة عليها من إدارة حانوتي.',
        'Your portal will be enabled after HANOUTI Admin reviews and approves your information.',
        'Votre espace sera activé après vérification et approbation par l’administration HANOUTI.'
      )
    : getLocalizedText(
        language,
        'راجع ملاحظة الإدارة أدناه، وتواصل مع الإدارة بشأن التصحيح أو طلب إعادة المراجعة.',
        'Review the Admin note below and contact Admin about corrections or another review.',
        'Consultez la remarque de l’administration et contactez-la pour corriger les informations ou demander une nouvelle vérification.'
      );

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <section
        role="status"
        className="rounded-2xl border border-[#E2E7E4] bg-white p-6 sm:p-8 text-center space-y-3"
      >
        <Icon className="w-10 h-10 mx-auto text-[#8E6B16]" aria-hidden="true" />
        <h1 className="text-xl font-bold text-[#111C17]">{title}</h1>
        <p className="text-sm leading-6 text-[#52635B]">{message}</p>
        {reason && (
          <p className="rounded-lg bg-[#FAFBF9] p-3 text-sm text-[#111C17]">
            {getLocalizedText(language, 'ملاحظة الإدارة:', 'Admin note:', 'Remarque de l’administration:')}{' '}
            {reason}
          </p>
        )}
      </section>
    </main>
  );
};
