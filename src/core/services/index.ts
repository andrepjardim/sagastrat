export { supabase } from "./supabase";
export {
  getProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
} from "./propertyService";
export { signIn, signOut, getSession } from "./authService";
export { getParishes } from "./parishService";
export {
  saveSession,
  getLastSession,
  getSessions,
  deleteSession,
} from "./sessionService";
export type { SessionState, AppSession } from "./sessionService";
export {
  getZones,
  createZone,
  updateZone,
  deleteZone,
  getRoutes,
  createRoute,
  updateRoute,
  deleteRoute,
  getConsultants,
  createConsultant,
} from "./zoneService";
export {
  getCertificates,
  getCertificateStats,
  getDistinctMunicipalities,
  getDistinctParishes,
  getAllNonGeocodedCertificates,
  getFailedGeocodeCertificates,
  updateGeocode,
  markGeocodeFailed,
  importCertAsProperty,
} from "./sceService";
export { getCertificateByPropertyId } from "./sceService";
export type { SceCertificate, CertFilter, CertificateStats } from "./sceService";
