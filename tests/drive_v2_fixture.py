"""Project synthetic v3 metadata into the v2 response used by retention."""
def metadata_v2(meta, tag):
    return dict(id=meta['id'], title=meta['name'], headRevisionId=meta['headRevisionId'],
                fileSize=meta['size'], labels={'trashed': meta.get('trashed', False)},
                properties=[dict(key=k, value=v, visibility='PRIVATE')
                            for k,v in meta.get('appProperties', {}).items()], etag=tag)
