import type { CI } from '../../../domain/schema-models'

// W1–W3 bytes predate the corrected hardware type for two unused IDC demo CIs.
export function expectedMigratedCis(cis: CI[]) {
  return cis.map(ci => ['ci-onprem-19', 'ci-onprem-20'].includes(ci.id)
    ? { ...ci, attributes: { ...ci.attributes, hypervisor: 'baremetal' } } : ci)
}
