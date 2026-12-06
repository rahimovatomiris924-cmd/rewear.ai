DROP POLICY IF EXISTS "Wardrobe photos are publicly readable" ON storage.objects;

CREATE POLICY "Authenticated users can view own wardrobe photos"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'wardrobe-photos'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );
