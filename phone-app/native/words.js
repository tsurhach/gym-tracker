// The few sentences only the phone app says.
import { lang } from "../js/i18n/index.js";
const W = {
  en: {
    title: "This phone",
    health: "Save workouts to Apple Health",
    healthSub: "Each workout you finish is added to the Health app with its start and end time. The app never reads your Health data.",
    healthNo: "Health is not available, or it is not allowed for this app. Check the Health app: Sharing > Apps.",
    healthFail: "This workout was saved here, but not in Apple Health.",
    notSaved: "The file was not saved: the window was closed before you chose a place.",
    fileFail: "The file could not be made. Try again.",
    copyFail: "The safety copy of your data could not be written. Your workout is still saved in the app. Free up some storage on the phone.",
    unreadable: "Your saved data could not be read. Nothing was deleted. Close the app completely and open it again.",
    retry: "Try again",
  },
  he: {
    title: "הטלפון הזה",
    health: "שמירת אימונים ב־Apple Health",
    healthSub: "כל אימון שמסתיים נוסף לאפליקציית הבריאות עם שעת ההתחלה והסיום. האפליקציה אף פעם לא קוראת את נתוני הבריאות שלך.",
    healthNo: "אפליקציית הבריאות לא זמינה, או שאין לאפליקציה הזו הרשאה. אפשר לבדוק באפליקציית הבריאות: שיתוף ← אפליקציות.",
    healthFail: "האימון נשמר כאן, אבל לא ב־Apple Health.",
    notSaved: "הקובץ לא נשמר: החלון נסגר לפני שנבחר מקום.",
    fileFail: "לא הצלחנו ליצור את הקובץ. כדאי לנסות שוב.",
    copyFail: "לא הצלחנו לכתוב את עותק הגיבוי של הנתונים. האימון עדיין שמור באפליקציה. כדאי לפנות מקום בטלפון.",
    unreadable: "לא הצלחנו לקרוא את הנתונים השמורים. שום דבר לא נמחק. יש לסגור את האפליקציה לגמרי ולפתוח שוב.",
    retry: "ניסיון נוסף",
  },
};
export const WORDS = W;
export const w = (k, l = lang()) => W[l]?.[k] ?? W.en[k];
