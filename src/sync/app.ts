/** Identité de cette app dans le compte Rhetor commun. */
export const APP_ID = 'r3';
export const APP_NAME = 'Rhetor III';
/** Collection Firestore de cette app : users/{uid}/records/… */
export const CLOUD_COLLECTION = 'records';
/** Préfixe des clés de stockage local de cette app. */
export const STORAGE_PREFIX = 'rhetor3';
/** Comptes administrateurs (accès toujours ouvert). */
export const ADMIN_EMAILS = ['isidorehf@gmail.com'];
/** Numéro WhatsApp de l'équipe (chiffres seulement, indicatif compris), pour activer un accès. */
export const WHATSAPP = String(import.meta.env.VITE_CONTACT_WHATSAPP ?? '').replace(/\D/g, '');
