/** A category's tree item id, which is also the id its expanded state is stored under. */
const getCategoryItemId = (key: string) => `parent-${key}`;

export default getCategoryItemId;
