const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_IMAGE_SIDE = 2000;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const readAs = (method, file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('That file could not be opened.'));
    reader[method](file);
  });

// Phone photos are often over the upload limit, so make them smaller first.
export async function shrinkImage(file, maxSide = MAX_IMAGE_SIDE) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('That picture could not be opened. Please use a JPG or PNG.');
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.88);
}

export async function prepareFile(file) {
  if (file.type === 'text/plain') return { text: await readAs('readAsText', file) };

  if (IMAGE_TYPES.includes(file.type)) {
    const dataUrl = await shrinkImage(file);
    return { file: { mimeType: 'image/jpeg', data: dataUrl.split(',')[1] } };
  }

  if (file.type === 'application/pdf') {
    if (file.size > MAX_FILE_BYTES) throw new Error('That PDF is over 3 MB. Please use a smaller one.');
    const dataUrl = await readAs('readAsDataURL', file);
    return { file: { mimeType: file.type, data: dataUrl.split(',')[1] } };
  }

  throw new Error('Please upload a PDF, JPG, PNG, WEBP or text file.');
}
