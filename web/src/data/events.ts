export const events = {
  wedding: {
    title: 'Wedding',
    month: 'June',
  },
  'night-out': {
    title: 'Night Out',
    month: 'March',
  },
  'ski-weekend': {
    title: 'Ski Weekend',
    month: 'February',
  },
  hawaii: {
    title: 'Hawaii',
    month: 'May',
  },
  reunion: {
    title: 'Reunion',
    month: 'August',
  },
  banff: {
    title: 'Banff',
    month: 'July',
  },
  'dinner-party': {
    title: 'Dinner Party',
    month: 'March',
  },
  greece: {
    title: 'Greece',
    month: 'June',
  },
  festival: {
    title: 'Festival',
    month: 'August',
  },
  birthday: {
    title: 'Birthday',
    month: 'April',
  },
  kyoto: {
    title: 'Kyoto',
    month: 'May',
  },
  cheers: {
    title: 'Cheers',
    month: 'May',
  },
  camping: {
    title: 'Camping',
    month: 'July',
  },
  paris: {
    title: 'Paris',
    month: 'September',
  },
  'halloween-party': {
    title: 'Halloween\nParty',
    month: 'October',
  },
  maldives: {
    title: 'Maldives',
    month: 'May',
  },
  'sunday-brunch': {
    title: 'Sunday Brunch',
    month: 'June',
  },
  'new-year': {
    title: 'New Year',
    month: 'January',
  },
} as const
export type EventId = keyof typeof events
export type CardColumns = readonly (readonly EventId[])[]
export const backdrop = [
  ['wedding', 'night-out', 'ski-weekend', 'hawaii'],
  ['reunion', 'banff', 'dinner-party'],
  ['greece', 'festival', 'birthday', 'kyoto'],
  ['cheers', 'camping', 'paris'],
  ['halloween-party', 'maldives', 'sunday-brunch', 'new-year'],
] as const satisfies CardColumns

export const gallery = [
  ['ski-weekend', 'kyoto'],
  ['greece', 'dinner-party'],
  ['reunion', 'halloween-party'],
  ['wedding', 'night-out'],
  ['birthday', 'banff'],
  ['festival', 'paris'],
  ['camping', 'maldives'],
] as const satisfies CardColumns
