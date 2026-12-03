module Flowers.Field exposing (area, input)

{-| Paper fields.

@docs input, area

-}

import Html exposing (Html, textarea)
import Html.Attributes exposing (class)


{-| A one-line field. The caller sets `type`, `value`, and events.
-}
input : List (Html.Attribute msg) -> Html msg
input attrs =
    Html.input (class "field" :: attrs) []


{-| A taller field for a letter or a note.
-}
area : List (Html.Attribute msg) -> Html msg
area attrs =
    textarea (class "field" :: attrs) []
