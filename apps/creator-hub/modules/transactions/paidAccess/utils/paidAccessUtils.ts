import usersClient from '@modules/clients/users';

const getUsernameFromUserIdMemo = new Map<number, Promise<string>>();

const fetchUsernameFromUserId = async (userId: number): Promise<string> => {
  try {
    const userDetails = await usersClient.getUserById(userId);
    const username = userDetails.name ?? userId.toString();
    return username;
  } catch {
    return userId.toString();
  }
};

const getUsernameFromUserId = (userId: number): Promise<string> => {
  let username = getUsernameFromUserIdMemo.get(userId);
  if (username === undefined) {
    username = fetchUsernameFromUserId(userId);
    getUsernameFromUserIdMemo.set(userId, username);
  }

  return username;
};

export default getUsernameFromUserId;
