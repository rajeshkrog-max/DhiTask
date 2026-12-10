/**
 * Stable ids for the zero-config Biology course.
 *
 * The JSON repository and the Postgres seed insert the same rows, so a
 * fresh checkout opens the same course map. Uploads mint new ids.
 * Safe to import from the server. The browser should read ids from the API.
 */

export const DEMO_USER_ID = "usr_rajesh_demo";
export const DEMO_COURSE_ID = "c0ffee00-0000-4000-8000-000000000001";
export const DEMO_DOC_ID = "c0ffee00-0000-4000-8000-000000000002";
export const GLYCOLYSIS_ID = "c0ffee00-0000-4000-8000-000000000011";
export const KREBS_ID = "c0ffee00-0000-4000-8000-000000000012";
export const ETS_ID = "c0ffee00-0000-4000-8000-000000000013";
export const DEMO_DECK_ID = "c0ffee00-0000-4000-8000-000000000021";
export const DEMO_STORAGE_KEY = "demo/sample-neet-biology.pdf";
