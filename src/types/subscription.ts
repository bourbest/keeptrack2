/** The signed-in user follows a client file: they are notified of its new documents, files and links. */
export interface Subscription {
  id: string
  clientId: string
  userId: string
  fromDate: Date
  createdOn: Date
}
