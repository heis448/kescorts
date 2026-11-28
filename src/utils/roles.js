// What people see for each account type. (The database and API keep using 'client' / 'escort'.)
//   client -> Member (Client)   — browses, chats, unlocks contacts
//   escort -> Model  (Escort)   — has a profile, gets members
// roleLabel gives the short name; roleLabelFull shows both so people learn that they mean the same thing.
export const roleLabel = (role) => (role === 'client' ? 'Member' : role === 'escort' ? 'Model' : role === 'admin' ? 'Admin' : role || '')
export const roleLabelFull = (role) => (role === 'client' ? 'Member (Client)' : role === 'escort' ? 'Model (Escort)' : roleLabel(role))
