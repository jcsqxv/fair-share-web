export const payTitle = (name: string | undefined) =>
  name ? `Pay ${name}` : 'Settle up'

export const proofTitle = (name: string | undefined) =>
  name ? `New proof for ${name}` : 'New proof'
