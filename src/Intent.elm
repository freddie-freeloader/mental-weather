module Intent exposing (tag)

import Json.Encode as Encode


tag : String -> List ( String, Encode.Value ) -> Encode.Value
tag name fields =
    Encode.object (( "tag", Encode.string name ) :: fields)
