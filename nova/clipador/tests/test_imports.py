import pytest

import main
import routes.video
import routes.clip
import services.downloader
import services.analyzer
import services.editor


def test_imports():
    assert main is not None
    assert routes.video is not None
    assert routes.clip is not None
    assert services.downloader is not None
    assert services.analyzer is not None
    assert services.editor is not None
