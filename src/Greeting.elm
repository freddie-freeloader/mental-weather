module Greeting exposing (view)

{-| The day line under the top bar. The bridge chooses the words.

@docs view

-}

import Html exposing (Html, div, h1, p, text)
import Html.Attributes exposing (class)


{-| `today` is the date line. `greeting` is the time of day. `lede` follows the chosen likeness.
-}
view : { today : String, greeting : String, lede : String } -> Html msg
view heading =
    div [ class "shell-slot" ]
        [ p [ class "today" ] [ text heading.today ]
        , h1 [ class "greeting" ] [ text heading.greeting ]
        , p [ class "lede" ] [ text heading.lede ]
        ]
