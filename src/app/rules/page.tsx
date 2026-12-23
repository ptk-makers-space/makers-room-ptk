import Link from 'next/link';

import { loadPolicy } from '@/lib/bookings/service';
import { DEFAULT_POLICY } from '@/lib/scheduling';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'כללי ההזמנות · MakersRoom PTK' };

/** Public page, so read the admin-tuned rules with the service client. */
async function loadPublicPolicy() {
  if (!isSupabaseConfigured()) return DEFAULT_POLICY;
  try {
    return await loadPolicy(createAdminClient());
  } catch {
    return DEFAULT_POLICY;
  }
}

const DAY_NAMES_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

/** "ראשון–חמישי" for a contiguous run of working days. */
function workingDaysLabel(days: number[]): string {
  if (days.length === 0) return '';
  const first = DAY_NAMES_HE[days[0]];
  const last = DAY_NAMES_HE[days[days.length - 1]];
  return first === last ? first : `${first}–${last}`;
}

/** Hebrew-friendly duration text, e.g. "שעתיים ו-30 דקות". */
function formatMinutesHe(total: number): string {
  const rounded = Math.round(total);
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;

  const hoursText = hours === 1 ? 'שעה' : hours === 2 ? 'שעתיים' : `${hours} שעות`;
  const minutesText = minutes === 1 ? 'דקה' : `${minutes} דקות`;

  if (hours === 0) return minutesText;
  if (minutes === 0) return hoursText;
  return `${hoursText} ו-${minutesText}`;
}

/**
 * Public explainer for the house rules. Kept readable without a session so a
 * prospective member can see how the queue works before signing in.
 */
export default async function RulesPage() {
  const policy = await loadPublicPolicy();
  const workingDays = workingDaysLabel(policy.workingDays);

  return (
    <main dir="rtl" lang="he" className="mx-auto max-w-3xl px-4 py-12">
      <Link href="/" className="text-sm text-slate-500 hover:text-slate-900">
        → חזרה ללוח הזמנים
      </Link>

      <h1 className="mt-6 text-2xl font-semibold text-slate-900">איך התור עובד</h1>
      <p className="mt-2 text-slate-600">
        שתי מדפסות, סדנה משותפת אחת. הכללים האלה שומרים על המכונות עסוקות, מונעים
        ממישהו אחד לתפוס את כל שעות היום, ומוודאים שעבודה דחופה עדיין יכולה לעבור.
      </p>

      <Rule title="הדפסות אישיות: רק פרויקטים של מייקרים">
        <p>
          בגלל מחסור במשאבים ועומס גבוה של משתמשים שמדפיסים צעצועים, פידג&apos;טים ודברים
          דומים שאפשר פשוט לקנות אונליין, השימוש במדפסות מוגבל להדפסות בקטגוריית
          &quot;מייקר&quot; בלבד: תכנון ועיצוב עצמי, חשיבה ופתרון בעיות, או חלק שאי אפשר
          לקנות במקום אחר. לפני כל הזמנה של הדפסה אישית צריך לאשר את הכלל הזה.
        </p>
        <p className="mt-2">
          <strong>מי שלא יפעל לפי הכלל עלול להיחסם מחדר המדפסות.</strong>
        </p>
      </Rule>

      <Rule title="אימות כתובת מייל של אינטל">
        <p>
          כדי להזמין צריך לאמת פעם אחת כתובת מייל של אינטל: נשלח אליה קוד בן 6 ספרות,
          ומזינים אותו באתר. כל כתובת אינטל יכולה לשמש חשבון אחד בלבד.
        </p>
      </Rule>

      <Rule title="אין תקרה נפרדת על אורך הדפסה">
        <p>
          הדפסת עבודה יכולה לרוץ כמה זמן שצריך. הדפסות אישיות מוגבלות על ידי המכסה
          החודשית והדפסת הלילה שמתוארות בהמשך, ולא על ידי תקרת אורך נפרדת.
        </p>
      </Rule>

      <Rule title="המלצה: הדפסות ארוכות ללילה">
        <p>
          להדפסה ארוכה מ־{formatMinutesHe(policy.longPrintThresholdMinutes)} נציע (ולא
          נחסום) להתחיל בחלון הלילה (
          <span dir="ltr">
            {policy.overnightStartHour}:00–{policy.overnightEndHour}:00
          </span>
          ), כשהמדפסת פנויה ממילא.
        </p>
      </Rule>

      {policy.bufferMinutes > 0 ? (
        <Rule title={`${policy.bufferMinutes} דקות ניקיון בין הדפסות`}>
          <p>
            בין שתי הדפסות על אותה מדפסת חייבות לעבור לפחות {policy.bufferMinutes} דקות,
            כדי לפנות את המשטח ולהכין את ההדפסה הבאה. אפשר לבחור שעות בקפיצות של{' '}
            {policy.slotGranularityMinutes} דקות.
          </p>
        </Rule>
      ) : (
        <Rule title="אפשר להזמין צמוד להדפסה הקודמת">
          <p>
            אין זמן מעבר חובה בין הדפסות: אם מישהו מזמין עד{' '}
            <span dir="ltr">12:00</span>, ההזמנה הבאה יכולה להתחיל ב־
            <span dir="ltr">12:00</span> בדיוק. אפשר לבחור שעות בקפיצות של{' '}
            {policy.slotGranularityMinutes} דקות.
          </p>
        </Rule>
      )}

      <Rule title="הצטרפו אליי — הדפסה משותפת">
        <p>
          בכל הזמנה אפשר לסמן <strong>&quot;שאחרים יוכלו להצטרף&quot;</strong>. חברים
          אחרים יראו את המשבצת מסומנת ב־👥 ויוכלו להצטרף אליה בלחיצה, להניח את החלקים
          שלהם על אותו משטח ולחסוך הדפסה נפרדת.
        </p>
        <p className="mt-2">
          הצטרפות <strong>לא נחשבת</strong> בזמן ההדפסה של המצטרף: היא לא נספרת במכסת
          הדפסות היום השבועית, לא במכסה החודשית ולא במספר ההזמנות הפתוחות. רק בעל
          המשבצת משלם עליה מהמכסה שלו.
        </p>
      </Rule>

      <Rule title="מכסה חודשית להדפסות אישיות">
        <p>
          בכל חודש קלנדרי אפשר להדפיס עד{' '}
          {formatMinutesHe(policy.monthlyFunMinutesCap)} של הדפסות אישיות.{' '}
          <strong>כל שעה נספרת</strong>: יום, ערב וסוף שבוע. היוצא מן הכלל היחיד הוא
          הדפסת הלילה החודשית, שהשעות שלה בתוך חלון הלילה לא נספרות.
        </p>
        <p className="mt-2">הדפסות עבודה ועבודה דחופה אינן נספרות במכסה.</p>
      </Rule>

      <Rule title="הדפסת לילה אחת בחודש">
        <p>
          בכל חודש קלנדרי אפשר להזמין עד{' '}
          {policy.maxOvernightPrintsPerMonth === 1
            ? 'הדפסת לילה אישית אחת'
            : `${policy.maxOvernightPrintsPerMonth} הדפסות לילה אישיות`}
          . הדפסת לילה היא הדפסה שלפחות{' '}
          {Math.round(policy.overnightCoverageRatio * 100)}% ממנה בתוך חלון הלילה (
          <span dir="ltr">
            {policy.overnightStartHour}:00–{policy.overnightEndHour}:00
          </span>
          ). השעות שלה בתוך החלון לא יורדות מהמכסה החודשית; שעות מחוץ לחלון כן.
        </p>
      </Rule>

      <Rule title="מכסת הדפסות היום בשבוע עבודה">
        <p>
          בשבוע עבודה ({workingDays}) אפשר להחזיק עד{' '}
          {policy.maxPrintsPerWorkingWeek === 1
            ? 'הדפסת יום אישית אחת'
            : `${policy.maxPrintsPerWorkingWeek} הדפסות יום אישיות`}
          , כלומר הדפסה שמתחילה בשעות העבודה (
          <span dir="ltr">
            {policy.primeTimeStartHour}:00–{policy.primeTimeEndHour}:00
          </span>
          ).
        </p>
      </Rule>

      <Rule title="אין פטור להזמנות של הרגע האחרון">
        <p>
          כל המכסות חלות תמיד. גם משבצת שנשארה פנויה ממש לפני תחילתה נספרת כרגיל במכסה
          החודשית, במכסת הלילה ובמכסה השבועית.
        </p>
      </Rule>

      <Rule title="עבודה דחופה קודמת להדפסות להנאה">
        <p>
          הזמנות מסומנות כ<strong>הנאה</strong>, <strong>עבודה</strong> או{' '}
          <strong>עבודה דחופה</strong>. עבודה דחופה יכולה להשתלט על משבצת שתפוסה על ידי
          הדפסה להנאה; בעל המשבצת מקבל הודעה במייל ובטלפון באופן מיידי. הזמנה דחופה
          לעולם לא דוחקת עבודה אחרת, ולעולם לא דוחקת הדפסה שכבר התחילה.
        </p>
        <p className="mt-2">
          אין מגבלה על כמות ההזמנות הדחופות — רק צריך לכתוב בשורה אחת למה זה דחוף, כדי
          שמי שנדחק יבין מה קרה.
        </p>
      </Rule>

      <Rule title="הזמנות פתוחות בו־זמנית">
        <p>
          אפשר להחזיק עד {policy.maxActiveReservations} הזמנות עתידיות במקביל, כדי
          שאי אפשר יהיה לתפוס מראש שורה ארוכה של משבצות. אין מגבלה על כמה רחוק קדימה
          מזמינים — הלוח פתוח לכל תאריך עתידי.
        </p>
      </Rule>

      <Rule title="ביטול הזמנה">
        <p>
          אי אפשר לבטל הדפסה שכבר התחילה. אם הדפסה נכשלה, פנו למנהל.
        </p>
        <p className="mt-2">
          ביטול הדפסה להנאה {policy.lateCancelHours} שעות או פחות לפני תחילתה יורד
          מהמכסה החודשית: {Math.round(policy.lateCancelPenaltyRatio * 100)}% מאורך
          המשבצת נספרים כאילו הודפסו.
        </p>
        <p className="mt-2">
          אם ההדפסה הקודמת על המדפסת חרגה מהזמן שלה ונכנסה למשבצת שלכם, אפשר דרך
          &quot;Previous print overran?&quot; לבטל בלי קנס, או לעדכן את שעת ההתחלה בפועל
          ולקצר או להאריך את ההדפסה (הארכה רק אם המדפסת פנויה). הזמן שאבד יורד מהמכסה של
          מי שחרג, וגם יכול להכניס אותו למינוס בחודש הבא. זו הדרך היחידה לקבל זמן בחזרה
          אחרי שהמשבצת התחילה.
        </p>
      </Rule>

      <Rule title="פרטי קשר">
        <p>
          לכל חבר שמורים כתובת מייל ומספר טלפון. הם גלויים לחברים מחוברים אחרים, כדי
          שאפשר יהיה לטפל במהירות בהדפסה שנכשלה, במשטח תפוס או במשבצת שנדחקה.
        </p>
      </Rule>

      <p className="mt-10 text-sm text-slate-400">
        מנהלים יכולים לכוונן כל מספר שמופיע כאן בלי פריסה מחדש.
      </p>
    </main>
  );
}

function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <div className="mt-2 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}
