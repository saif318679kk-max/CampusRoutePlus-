/**
 * Integration boundary for a future, authorized UOG student-records service.
 * Do not treat a university-looking address or a matching format as enrollment verification.
 * The university must provide an authenticated API, access policy, data contract and test data.
 * Keep verification disabled until the real adapter and failure handling are implemented and tested.
 */
export type UniversityVerification = {status:'not_connected'} | {status:'verified'} | {status:'not_found'};
export async function verifyUniversityRecord(_rollNumber:string,_universityEmail:string):Promise<UniversityVerification> {
  return {status:'not_connected'};
}
