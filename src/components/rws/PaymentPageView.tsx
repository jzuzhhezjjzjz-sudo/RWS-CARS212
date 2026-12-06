import {
  Building2,
  Check,
  Copy,
  Landmark,
  MessageCircle,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { type RwsLang } from '../../data/rwsData';
import { downloadActivationReceiptPdf } from '../../utils/receiptPdf';
import {
  ADMIN_ACTIVATION_WHATSAPP,
  BANK_TRANSFER_DETAILS,
  SUBSCRIPTION_PACKS,
  buildDirectPaymentWhatsappUrl,
  buildPremiumActivationRequestWhatsappUrl,
  generateActivationReference,
  getSubscriptionPackById,
  type SubscriptionPackId,
} from '../../utils/rwsLogic';

interface PaymentPageViewProps {
  lang: RwsLang;
  agencyId?: string;
  initialAgencyName?: string;
  initialFullName?: string;
  initialPhone?: string;
  embedded?: boolean;
  onBack?: () => void;
}

interface ReceiptState {
  reference: string;
  dateLabel: string;
  packId: SubscriptionPackId;
  agencyName: string;
  fullName: string;
  phone: string;
  bankOrRib: string;
}

const COPY = {
  ar: {
    back: 'رجوع',
    kicker: 'اشتراك الوكالات · تفعيل فوري عبر التحويل البنكي',
    title: 'اختر باقة الاشتراك الخاصة بوكالتك',
    subtitle:
      'اختر الباقة المناسبة، قم بإجراء التحويل البنكي باستخدام بيانات الحساب أدناه، ثم أرسل وصل التحويل عبر WhatsApp ليتم تفعيل حسابك فوراً.',
    choosePackHeading: '1. اختر الباقة المناسبة',
    popularBadge: 'الأكثر اختياراً',
    selectedLabel: 'مختارة',
    perks: [
      'نشر غير محدود للسيارات',
      'شارة «وكالة موثوقة»',
      'ظهور فوري في «سيارات للكراء»',
    ],
    bankSectionHeading: '2. بيانات التحويل البنكي',
    bankSectionHint:
      'قم بتحويل مبلغ الباقة المختارة إلى الحساب البنكي التالي ثم أرسل صورة الوصل عبر WhatsApp.',
    bankLabel: 'البنك',
    holderLabel: 'صاحب الحساب',
    ribLabel: 'رقم الحساب البنكي RIB (24 رقماً)',
    amountToTransferLabel: 'المبلغ المطلوب تحويله',
    copyRibBtn: 'نسخ RIB',
    copiedRibBtn: 'تم نسخ RIB',
    agencyIdLabel: 'معرّف الوكالة (ID)',
    sendWhatsappBtn: 'إرسال الوصل عبر WhatsApp',
    directWhatsappHint:
      'يفتح WhatsApp الإدارة (+212 603-420388) مع رسالة جاهزة تتضمن اسم الوكالة ومعرّفها والباقة المختارة.',
    step1Badge: 'الباقة والتحويل',
    step2Badge: 'وصل PDF (اختياري)',
    formTitle: 'إنشاء وصل طلب PDF رسمي (اختياري)',
    formHint:
      'يمكنك أيضاً ملء بياناتك أدناه لتحميل وصل PDF وإرفاقه مع وصل التحويل البنكي عبر WhatsApp.',
    agencyNameLabel: 'اسم الوكالة *',
    agencyNamePlaceholder: 'مثال: Atlas Car Location',
    fullNameLabel: 'الاسم الكامل *',
    fullNamePlaceholder: 'مثال: كريم العمراني',
    phoneLabel: 'رقم الهاتف / WhatsApp *',
    phonePlaceholder: '+212 6XX-XXXXXX',
    bankOrRibLabel: 'مرجع التحويل أو البنك المرسل (اختياري)',
    bankOrRibPlaceholder: 'اختياري — البنك المرسل أو رقم العملية',
    confirmBtn: 'إنشاء الوصل PDF',
    validationError:
      'يرجى إدخال اسم الوكالة والاسم الكامل ورقم الهاتف بشكل صحيح.',
    receiptTitle: 'وصل طلب التفعيل — RWS CARS',
    receiptSubtitle:
      'حمّل هذا الوصل بصيغة PDF ثم أرسله مع إثبات التحويل البنكي عبر WhatsApp.',
    refLabel: 'رقم المرجع',
    dateLabel: 'التاريخ',
    planLabel: 'الباقة المختارة',
    notProvided: 'غير محدد',
    privacyNote:
      'بمجرد استلام وصل التحويل عبر WhatsApp، يقوم المسؤول بتفعيل الباقة المختارة ويفتح حساب وكالتك فوراً في الوقت الحقيقي.',
    downloadPdfBtn: 'تحميل الوصل PDF',
    pdfDownloadedNote:
      'تم تحميل ملف PDF بنجاح — يرجى إرفاقه في رسالة WhatsApp.',
    pdfErrorNote: 'تعذر إنشاء ملف PDF، يرجى المحاولة مرة أخرى.',
    editDetailsBtn: 'تعديل البيانات',
  },
  fr: {
    back: 'Retour',
    kicker: 'Abonnement Agence · Activation rapide par virement bancaire',
    title: 'Choisissez votre pack d’abonnement',
    subtitle:
      'Sélectionnez la formule adaptée à votre agence, effectuez le virement bancaire vers le compte ci-dessous puis envoyez votre reçu sur WhatsApp pour un déblocage immédiat.',
    choosePackHeading: '1. Sélectionnez votre formule',
    popularBadge: 'Populaire',
    selectedLabel: 'Sélectionné',
    perks: [
      'Annonces illimitées',
      'Badge « Agence Vérifiée »',
      'Visible dans « Voitures à louer »',
    ],
    bankSectionHeading: '2. Coordonnées de virement bancaire',
    bankSectionHint:
      'Effectuez le virement correspondant au pack choisi puis envoyez la capture ou le reçu sur WhatsApp.',
    bankLabel: 'Banque',
    holderLabel: 'Titulaire du compte',
    ribLabel: 'RIB (24 chiffres)',
    amountToTransferLabel: 'Montant à virer',
    copyRibBtn: 'Copier le RIB',
    copiedRibBtn: 'RIB copié',
    agencyIdLabel: 'ID Agence',
    sendWhatsappBtn: 'Envoyer le reçu sur WhatsApp',
    directWhatsappHint:
      'Redirige vers WhatsApp (+212 603-420388) avec un message pré-rempli contenant votre pack choisi, le nom et l’ID de votre agence.',
    step1Badge: 'Pack & Virement',
    step2Badge: 'Reçu PDF (optionnel)',
    formTitle: 'Générer un reçu PDF officiel (optionnel)',
    formHint:
      'Vous pouvez également renseigner vos coordonnées ci-dessous pour générer un reçu PDF à joindre sur WhatsApp.',
    agencyNameLabel: 'Nom de l’agence *',
    agencyNamePlaceholder: 'Ex : Atlas Car Location',
    fullNameLabel: 'Nom complet *',
    fullNamePlaceholder: 'Ex : Karim El Amrani',
    phoneLabel: 'Numéro de téléphone / WhatsApp *',
    phonePlaceholder: '+212 6XX-XXXXXX',
    bankOrRibLabel: 'Référence du virement / Votre banque (optionnel)',
    bankOrRibPlaceholder: 'Optionnel — Nom de banque ou référence virement',
    confirmBtn: 'Générer le reçu PDF',
    validationError:
      'Veuillez renseigner le nom de l’agence, votre nom complet et votre numéro de téléphone.',
    receiptTitle: 'Reçu de demande — RWS CARS',
    receiptSubtitle:
      'Téléchargez ce reçu en PDF puis envoyez-le sur WhatsApp avec votre justificatif de virement.',
    refLabel: 'Référence unique',
    dateLabel: 'Date',
    planLabel: 'Pack choisi',
    notProvided: 'Non renseigné',
    privacyNote:
      'Dès réception de votre reçu sur WhatsApp, l’administrateur active votre pack et votre portail agence se débloque immédiatement en temps réel.',
    downloadPdfBtn: 'Télécharger le reçu (PDF)',
    pdfDownloadedNote:
      'Reçu PDF téléchargé — pensez à le joindre dans votre message WhatsApp.',
    pdfErrorNote: 'Impossible de générer le PDF. Veuillez réessayer.',
    editDetailsBtn: 'Modifier les informations',
  },
  en: {
    back: 'Back',
    kicker: 'Agency Subscription · Fast Bank Transfer Activation',
    title: 'Choose Your Agency Subscription Pack',
    subtitle:
      'Select your preferred plan, complete the bank transfer using the details below, and send your transfer receipt on WhatsApp for immediate activation.',
    choosePackHeading: '1. Select Your Pack',
    popularBadge: 'Popular',
    selectedLabel: 'Selected',
    perks: [
      'Unlimited car listings',
      'Verified Agency badge',
      'Visible in "Voitures à louer"',
    ],
    bankSectionHeading: '2. Bank Transfer Details',
    bankSectionHint:
      'Transfer the selected pack amount to the account below, then send your payment proof via WhatsApp.',
    bankLabel: 'Bank',
    holderLabel: 'Account Holder',
    ribLabel: 'RIB (24 digits)',
    amountToTransferLabel: 'Amount to transfer',
    copyRibBtn: 'Copy RIB',
    copiedRibBtn: 'RIB Copied',
    agencyIdLabel: 'Agency ID',
    sendWhatsappBtn: 'Send Receipt on WhatsApp',
    directWhatsappHint:
      'Opens Admin WhatsApp (+212 603-420388) with a pre-filled message containing your selected pack, agency name, and agency ID.',
    step1Badge: 'Pack & Transfer',
    step2Badge: 'PDF Receipt (optional)',
    formTitle: 'Generate an Official PDF Receipt (optional)',
    formHint:
      'You can also enter your details below to download a PDF receipt to attach on WhatsApp.',
    agencyNameLabel: 'Agency Name *',
    agencyNamePlaceholder: 'e.g. Atlas Car Location',
    fullNameLabel: 'Full Name *',
    fullNamePlaceholder: 'e.g. Karim El Amrani',
    phoneLabel: 'Phone / WhatsApp Number *',
    phonePlaceholder: '+212 6XX-XXXXXX',
    bankOrRibLabel: 'Transfer Reference / Your Bank (Optional)',
    bankOrRibPlaceholder: 'Optional — Bank name or transfer reference',
    confirmBtn: 'Generate PDF Receipt',
    validationError:
      'Please enter your agency name, full name, and phone number.',
    receiptTitle: 'Activation Request Receipt — RWS CARS',
    receiptSubtitle:
      'Download this receipt as PDF, then send it via WhatsApp with your bank transfer proof.',
    refLabel: 'Reference Number',
    dateLabel: 'Date',
    planLabel: 'Selected Pack',
    notProvided: 'Not provided',
    privacyNote:
      'Once your receipt is received on WhatsApp, the admin activates your chosen pack and your agency portal unlocks immediately in real time.',
    downloadPdfBtn: 'Download Receipt (PDF)',
    pdfDownloadedNote:
      'PDF downloaded — please attach it when sending your WhatsApp message.',
    pdfErrorNote: 'Could not generate PDF. Please try again.',
    editDetailsBtn: 'Edit Details',
  },
} as const;

function formatReceiptDate(lang: RwsLang): string {
  const now = new Date();
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for iframe clipboard restrictions
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function PaymentPageView({
  lang,
  agencyId = '',
  initialAgencyName = '',
  initialFullName = '',
  initialPhone = '',
  embedded = false,
  onBack,
}: PaymentPageViewProps) {
  const t = COPY[lang];

  const [selectedPackId, setSelectedPackId] =
    useState<SubscriptionPackId>('3m');
  const [ribCopied, setRibCopied] = useState(false);

  const [agencyName, setAgencyName] = useState(() => initialAgencyName);
  const [fullName, setFullName] = useState(() => initialFullName);
  const [phone, setPhone] = useState(() => initialPhone);
  const [bankOrRib, setBankOrRib] = useState('');

  const agencyDirtyRef = useRef(Boolean(initialAgencyName));
  const fullNameDirtyRef = useRef(Boolean(initialFullName));
  const phoneDirtyRef = useRef(Boolean(initialPhone));

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptState | null>(null);
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'downloaded' | 'error'>(
    'idle'
  );

  const selectedPack = getSubscriptionPackById(selectedPackId);
  const receiptPack = receipt
    ? getSubscriptionPackById(receipt.packId)
    : selectedPack;

  useEffect(() => {
    if (initialAgencyName && !agencyDirtyRef.current) {
      agencyDirtyRef.current = true;
      setAgencyName(initialAgencyName);
    }
  }, [initialAgencyName]);

  useEffect(() => {
    if (initialFullName && !fullNameDirtyRef.current) {
      fullNameDirtyRef.current = true;
      setFullName(initialFullName);
    }
  }, [initialFullName]);

  useEffect(() => {
    if (initialPhone && !phoneDirtyRef.current) {
      phoneDirtyRef.current = true;
      setPhone(initialPhone);
    }
  }, [initialPhone]);

  useEffect(() => {
    if (!ribCopied) return;
    const timer = window.setTimeout(() => setRibCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [ribCopied]);

  const handleCopyRib = async () => {
    await copyTextToClipboard(BANK_TRANSFER_DETAILS.ribFormatted);
    setRibCopied(true);
  };

  const handleConfirmStep1 = (e: FormEvent) => {
    e.preventDefault();
    if (
      agencyName.trim().length < 2 ||
      fullName.trim().length < 2 ||
      phone.trim().length < 6
    ) {
      setErrorMsg(t.validationError);
      return;
    }

    setErrorMsg(null);
    setPdfStatus('idle');
    setReceipt({
      reference: generateActivationReference(),
      dateLabel: formatReceiptDate(lang),
      packId: selectedPackId,
      agencyName: agencyName.trim(),
      fullName: fullName.trim(),
      phone: phone.trim(),
      bankOrRib: bankOrRib.trim(),
    });
  };

  const handleDownloadPdf = () => {
    if (!receipt) return;
    const pack = getSubscriptionPackById(receipt.packId);
    try {
      downloadActivationReceiptPdf({
        reference: receipt.reference,
        dateLabel: receipt.dateLabel,
        agencyId,
        agencyName: receipt.agencyName,
        fullName: receipt.fullName,
        phone: receipt.phone,
        bankOrRib: receipt.bankOrRib,
        packLabel: pack.label.fr,
        packPriceMad: pack.priceMad,
        packDurationDays: pack.durationDays,
        lang,
      });
      setPdfStatus('downloaded');
    } catch {
      setPdfStatus('error');
    }
  };

  const directWhatsappUrl = buildDirectPaymentWhatsappUrl({
    lang,
    packId: selectedPackId,
    agencyId,
    agencyName: agencyName || initialAgencyName,
    fullName: fullName || initialFullName,
    phone: phone || initialPhone,
    adminWhatsappDigits: ADMIN_ACTIVATION_WHATSAPP,
  });

  const whatsappUrl = receipt
    ? buildPremiumActivationRequestWhatsappUrl({
        lang,
        packId: receipt.packId,
        reference: receipt.reference,
        agencyId,
        agencyName: receipt.agencyName,
        fullName: receipt.fullName,
        phone: receipt.phone,
        bankOrRib: receipt.bankOrRib,
        adminWhatsappDigits: ADMIN_ACTIVATION_WHATSAPP,
      })
    : '';

  return (
    <section
      id="paymentView"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={
        embedded
          ? 'w-full text-[#111111]'
          : 'max-w-3xl mx-auto px-4 py-4 text-[#111111]'
      }
    >
      <div className="flex items-center justify-between gap-3 mb-6">
        {onBack && !embedded ? (
          <button
            id="btnBackToAgency"
            type="button"
            onClick={onBack}
            className="text-sm font-medium text-[#6b7280] hover:text-[#111111] cursor-pointer"
          >
            ← {t.back}
          </button>
        ) : (
          <p className="text-xs font-semibold text-[#059669]">{t.kicker}</p>
        )}

        <div className="flex items-center gap-3 text-xs font-medium">
          <span
            className={!receipt ? 'text-[#111111] font-semibold' : 'text-[#6b7280]'}
          >
            {t.step1Badge}
          </span>
          <span aria-hidden="true" className="text-[#d1d5db]">
            /
          </span>
          <span
            className={receipt ? 'text-[#111111] font-semibold' : 'text-[#6b7280]'}
          >
            {t.step2Badge}
          </span>
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-2 [text-wrap:balance]">
          {t.title}
        </h2>
        <p className="text-sm text-[#6b7280] leading-relaxed">{t.subtitle}</p>
      </div>

      {/* 1. Three Selectable Subscription Packs */}
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#6b7280] mb-3">
          {t.choosePackHeading}
        </p>
        <div
          id="subscriptionPacksGrid"
          role="radiogroup"
          aria-label={t.choosePackHeading}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          {SUBSCRIPTION_PACKS.map((pack) => {
            const isSelected = selectedPackId === pack.id;
            return (
              <button
                key={pack.id}
                id={`packCard-${pack.id}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedPackId(pack.id)}
                className={`relative text-start p-5 rounded-sm border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-[#111111] bg-[#fafafa] ring-1 ring-[#111111]'
                    : 'border-[#e5e5e5] bg-white hover:border-[#9ca3af]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#111111]">
                      {pack.label[lang]}
                    </span>
                    {pack.popular && (
                      <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide bg-[#059669] text-white rounded-sm">
                        {t.popularBadge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span
                      dir="ltr"
                      className="text-3xl font-extrabold tabular-nums text-[#111111]"
                    >
                      {pack.priceMad} DH
                    </span>
                  </div>

                  <p className="text-xs text-[#6b7280]">
                    {pack.periodLabel[lang]}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#e5e5e5] flex items-center justify-between gap-2 text-xs">
                  <span
                    className={
                      pack.savingsNote
                        ? 'font-semibold text-[#059669]'
                        : 'text-[#6b7280]'
                    }
                  >
                    {pack.savingsNote ? pack.savingsNote[lang] : `+${pack.durationDays} j`}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isSelected ? 'text-[#111111]' : 'text-[#9ca3af]'
                    }`}
                  >
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                    )}
                    <span>{isSelected ? t.selectedLabel : ''}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-xs font-medium text-[#4b5563]">
          {t.perks.map((perk) => (
            <li key={perk}>✓ {perk}</li>
          ))}
        </ul>
      </div>

      {/* 2. Bank Transfer Details (Attijariwafa bank + Copyable 24-digit RIB) + WhatsApp Receipt CTA */}
      <div
        id="bankTransferCard"
        className="border border-[#e5e5e5] rounded-sm bg-white overflow-hidden mb-6"
      >
        <div className="bg-[#111111] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              {t.bankSectionHeading}
            </p>
            <p className="text-xs text-neutral-300 mt-0.5">
              {t.bankSectionHint}
            </p>
          </div>
          <div className="text-end">
            <p className="text-[11px] uppercase tracking-wider text-neutral-400">
              {t.amountToTransferLabel}
            </p>
            <p
              id="selectedPackAmountSummary"
              dir="ltr"
              className="text-lg font-extrabold tabular-nums text-white"
            >
              {selectedPack.label[lang]} · {selectedPack.priceMad} DH
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-[#e5e5e5] rounded-sm p-4 bg-[#fafafa]">
              <p className="text-xs text-[#6b7280] mb-1 inline-flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.bankLabel}</span>
              </p>
              <p
                id="bankTransferName"
                className="text-sm sm:text-base font-bold text-[#111111]"
              >
                {BANK_TRANSFER_DETAILS.bankName}
              </p>
            </div>

            <div className="border border-[#e5e5e5] rounded-sm p-4 bg-[#fafafa]">
              <p className="text-xs text-[#6b7280] mb-1 inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.holderLabel}</span>
              </p>
              <p
                id="bankAccountHolder"
                className="text-sm sm:text-base font-bold text-[#111111]"
              >
                {BANK_TRANSFER_DETAILS.accountHolder}
              </p>
            </div>
          </div>

          {/* Copyable 24-digit RIB */}
          <div className="border border-[#111111] rounded-sm p-4 bg-[#fafafa] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#6b7280] mb-1 inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.ribLabel}</span>
              </p>
              <p
                id="bankRibValue"
                dir="ltr"
                className="font-mono text-base sm:text-lg font-extrabold tracking-wide text-[#111111] select-all break-all"
              >
                {BANK_TRANSFER_DETAILS.ribFormatted}
              </p>
            </div>

            <button
              id="btnCopyRib"
              type="button"
              onClick={() => void handleCopyRib()}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-sm transition-colors cursor-pointer shrink-0 ${
                ribCopied
                  ? 'bg-[#059669] text-white'
                  : 'bg-[#111111] hover:bg-neutral-800 text-white'
              }`}
            >
              {ribCopied ? (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{ribCopied ? t.copiedRibBtn : t.copyRibBtn}</span>
            </button>
          </div>

          {agencyId && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4b5563] pt-1">
              <span className="text-[#6b7280]">{t.agencyIdLabel} :</span>
              <code
                id="paymentAgencyId"
                dir="ltr"
                className="font-mono font-semibold text-[#111111] bg-[#fafafa] border border-[#e5e5e5] px-2 py-0.5 rounded-sm"
              >
                {agencyId}
              </code>
            </div>
          )}

          {/* Primary CTA: Send Receipt on WhatsApp */}
          <div className="pt-2 space-y-2 border-t border-[#e5e5e5]">
            <a
              id="btnDirectPayWhatsapp"
              href={directWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-sm bg-[#059669] hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {t.sendWhatsappBtn} — {selectedPack.whatsappPackName[lang]}
              </span>
            </a>
            <p className="text-xs text-[#6b7280] text-center">
              {t.directWhatsappHint}
            </p>
          </div>
        </div>
      </div>

      {/* OPTIONAL STEP 1: Generate PDF Receipt */}
      {!receipt && (
        <div
          id="paymentStep1Card"
          className="border border-[#e5e5e5] rounded-sm p-6 sm:p-7 bg-white"
        >
          <div className="pb-4 mb-5 border-b border-[#e5e5e5]">
            <h3 className="text-base font-semibold text-[#111111] mb-1">
              {t.formTitle}
            </h3>
            <p className="text-xs text-[#6b7280]">{t.formHint}</p>
          </div>

          <form
            id="premiumRequestForm"
            onSubmit={handleConfirmStep1}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="reqAgencyName"
                className="block text-xs font-medium text-[#111111] mb-1.5"
              >
                {t.agencyNameLabel}
              </label>
              <input
                id="reqAgencyName"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={agencyName}
                onChange={(e) => {
                  agencyDirtyRef.current = true;
                  setAgencyName(e.target.value);
                }}
                placeholder={t.agencyNamePlaceholder}
                className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2.5 text-sm rounded-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reqFullName"
                  className="block text-xs font-medium text-[#111111] mb-1.5"
                >
                  {t.fullNameLabel}
                </label>
                <input
                  id="reqFullName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => {
                    fullNameDirtyRef.current = true;
                    setFullName(e.target.value);
                  }}
                  placeholder={t.fullNamePlaceholder}
                  className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2.5 text-sm rounded-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="reqPhone"
                  className="block text-xs font-medium text-[#111111] mb-1.5"
                >
                  {t.phoneLabel}
                </label>
                <input
                  id="reqPhone"
                  type="tel"
                  required
                  minLength={6}
                  maxLength={25}
                  dir="ltr"
                  value={phone}
                  onChange={(e) => {
                    phoneDirtyRef.current = true;
                    setPhone(e.target.value);
                  }}
                  placeholder={t.phonePlaceholder}
                  className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2.5 text-sm rounded-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reqBankOrRib"
                className="block text-xs font-medium text-[#111111] mb-1.5"
              >
                {t.bankOrRibLabel}
              </label>
              <input
                id="reqBankOrRib"
                type="text"
                maxLength={120}
                value={bankOrRib}
                onChange={(e) => setBankOrRib(e.target.value)}
                placeholder={t.bankOrRibPlaceholder}
                className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2.5 text-sm rounded-sm"
              />
            </div>

            {errorMsg && (
              <p id="reqFormError" className="text-xs text-red-600">
                {errorMsg}
              </p>
            )}

            <button
              id="btnConfirmRequest"
              type="submit"
              className="w-full py-3.5 px-5 rounded-sm bg-[#111111] hover:bg-neutral-800 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              {t.confirmBtn} ({selectedPack.whatsappPackName[lang]})
            </button>
          </form>
        </div>
      )}

      {/* OPTIONAL STEP 2: PDF Receipt Ready */}
      {receipt && (
        <div id="activationReceiptBox" className="space-y-5">
          <div
            id="officialReceiptCard"
            className="border border-[#e5e5e5] rounded-sm overflow-hidden bg-white"
          >
            <div className="bg-[#111111] text-white px-6 py-5 border-b-2 border-[#059669] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">{t.receiptTitle}</h3>
                <p className="text-xs text-neutral-300 mt-0.5">
                  {t.receiptSubtitle}
                </p>
              </div>
              <button
                id="btnEditRequestDetails"
                type="button"
                onClick={() => {
                  setReceipt(null);
                  setPdfStatus('idle');
                }}
                className="text-xs underline text-neutral-300 hover:text-white cursor-pointer"
              >
                {t.editDetailsBtn}
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#fafafa] border border-[#e5e5e5] rounded-sm p-4">
                <div>
                  <p className="text-xs text-[#6b7280] mb-0.5">{t.refLabel}</p>
                  <p
                    id="receiptReference"
                    dir="ltr"
                    className="font-mono text-base font-bold text-[#111111]"
                  >
                    {receipt.reference}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6b7280] mb-0.5">{t.dateLabel}</p>
                  <p
                    id="receiptDate"
                    className="text-sm font-semibold text-[#111111]"
                  >
                    {receipt.dateLabel}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#f0f0f0]">
                  <span className="text-xs text-[#6b7280]">{t.planLabel}</span>
                  <span id="receiptPlan" className="font-semibold text-[#111111]">
                    {receiptPack.whatsappPackName[lang]} (+{receiptPack.durationDays}{' '}
                    j)
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#f0f0f0]">
                  <span className="text-xs text-[#6b7280]">
                    {t.agencyNameLabel.replace(' *', '')}
                  </span>
                  <span
                    id="receiptAgencyName"
                    className="font-semibold text-[#111111]"
                  >
                    {receipt.agencyName}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#f0f0f0]">
                  <span className="text-xs text-[#6b7280]">
                    {t.fullNameLabel.replace(' *', '')}
                  </span>
                  <span
                    id="receiptFullName"
                    className="font-semibold text-[#111111]"
                  >
                    {receipt.fullName}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#f0f0f0]">
                  <span className="text-xs text-[#6b7280]">
                    {t.phoneLabel.replace(' *', '')}
                  </span>
                  <span
                    id="receiptPhone"
                    dir="ltr"
                    className="font-mono font-semibold text-[#111111]"
                  >
                    {receipt.phone}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs text-[#6b7280]">
                    {t.bankOrRibLabel}
                  </span>
                  <span
                    id="receiptBankOrRib"
                    className="font-medium text-[#111111]"
                  >
                    {receipt.bankOrRib || t.notProvided}
                  </span>
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-sm p-3.5 text-xs text-emerald-900">
                {t.privacyNote}
              </div>
            </div>
          </div>

          {pdfStatus === 'downloaded' && (
            <p
              id="pdfDownloadSuccessMsg"
              className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-sm px-4 py-2.5 text-center"
            >
              ✓ {t.pdfDownloadedNote}
            </p>
          )}
          {pdfStatus === 'error' && (
            <p
              id="pdfDownloadErrorMsg"
              className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-sm px-4 py-2.5 text-center"
            >
              {t.pdfErrorNote}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              id="btnDownloadReceiptPdf"
              type="button"
              onClick={handleDownloadPdf}
              className="w-full py-3.5 px-5 rounded-sm border border-[#111111] bg-white hover:bg-[#fafafa] text-[#111111] text-sm font-bold transition-colors cursor-pointer"
            >
              {t.downloadPdfBtn}
            </button>

            <a
              id="btnSendReceiptWhatsapp"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-3.5 px-5 rounded-sm bg-[#059669] hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              {t.sendWhatsappBtn}
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
